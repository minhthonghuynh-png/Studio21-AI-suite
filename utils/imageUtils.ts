import ExifReader from 'exifreader';
import type { ImageFile } from '../types';

/**
 * Maps input dimensions to the closest aspect ratio supported by the Gemini API.
 */
export const getClosestGeminiAspectRatio = (width?: number, height?: number): "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1" => {
  if (!width || !height) return "1:1";
  
  const ratio = width / height;
  const supported = [
    { name: "1:1", val: 1.0 },
    { name: "3:4", val: 0.75 },
    { name: "4:3", val: 1.333 },
    { name: "9:16", val: 0.5625 },
    { name: "16:9", val: 1.777 },
    { name: "3:2", val: 1.5 },
    { name: "2:1", val: 2.0 },
  ];

  let closest = supported[0];
  let minDiff = Math.abs(ratio - closest.val);

  for (let i = 1; i < supported.length; i++) {
    const diff = Math.abs(ratio - supported[i].val);
    if (diff < minDiff) {
      minDiff = diff;
      closest = supported[i];
    }
  }

  return closest.name as any;
};

const extractThumbnailFromRaw = async (file: File): Promise<Blob | null> => {
  try {
    const buffer = await file.arrayBuffer();
    
    // 1. Try ExifReader first (fast and reliable for standard tags)
    try {
      const tags = ExifReader.load(buffer);
      const previewTags = ['Thumbnail', 'PreviewImage', 'JpgFromRaw', 'OtherImage', 'ImageDescription'];
      
      for (const tagName of previewTags) {
        const tag = tags[tagName] as any;
        if (tag && tag.image && tag.image.length > 10000) { // Ensure it's not just a tiny icon
          return new Blob([tag.image], { type: 'image/jpeg' });
        }
      }
    } catch (e) {
      console.warn("ExifReader failed, falling back to manual search", e);
    }

    // 2. Fallback: Manual robust search for the largest embedded JPEG
    const view = new Uint8Array(buffer);
    let bestStart = -1;
    let bestEnd = -1;
    let maxLen = 0;

    // We search for JPEG SOI (FF D8 FF)
    for (let i = 0; i < view.length - 1024; i++) {
      if (view[i] === 0xFF && view[i+1] === 0xD8 && view[i+2] === 0xFF) {
        // Potential JPEG start. Now look for EOI (FF D9) from the end of a reasonable range
        // We limit search to 20MB from start to avoid hanging on massive files
        const searchEnd = Math.min(i + 20 * 1024 * 1024, view.length);
        
        // Optimization: typically previews are at the beginning or end. 
        // We'll look for EOI in chunks or just scan backwards from searchEnd
        for (let j = searchEnd - 2; j > i + 1024; j--) {
          if (view[j] === 0xFF && view[j+1] === 0xD9) {
            const currentLen = j + 2 - i;
            if (currentLen > maxLen) {
              maxLen = currentLen;
              bestStart = i;
              bestEnd = j + 2;
            }
            break; // Found EOI for this SOI
          }
        }
        
        // If we found a substantial image (>500KB), it's likely the main preview
        if (maxLen > 500 * 1024) {
          // We could stop here, but let's check a few more spots just in case there's a bigger one
          // Sony ARWs often have a small thumb then a large preview.
          if (maxLen > 2 * 1024 * 1024) break; 
        }
      }
    }

    if (bestStart !== -1) {
      return new Blob([view.slice(bestStart, bestEnd)], { type: 'image/jpeg' });
    }
    
    return null;
  } catch (e) {
    console.error("Error in extractThumbnailFromRaw:", e);
    return null;
  }
};

export const fileToImageFile = (file: File): Promise<ImageFile> => {
  return new Promise(async (resolve, reject) => {
    const isImage = file.type.startsWith('image/');
    const isRaw = file.name.toLowerCase().endsWith('.arw');

    if (isImage || isRaw) {
      let sourceBlob: Blob | File = file;

      if (isRaw) {
        const thumb = await extractThumbnailFromRaw(file);
        if (thumb) {
          sourceBlob = thumb;
        } else {
          return reject(new Error('Could not extract preview from Sony RAW file. Please ensure it has an embedded preview.'));
        }
      }

      const reader = new FileReader();
      reader.onload = (readerEvent) => {
        const img = new Image();
        img.onload = () => {
           const MAX_DIMENSION = 1536;
           let width = img.width;
           let height = img.height;

           if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
              if (width > height) {
                 height = Math.round((height * MAX_DIMENSION) / width);
                 width = MAX_DIMENSION;
              } else {
                 width = Math.round((width * MAX_DIMENSION) / height);
                 height = MAX_DIMENSION;
              }
           }

           const canvas = document.createElement('canvas');
           canvas.width = width;
           canvas.height = height;
           const ctx = canvas.getContext('2d');
           if (!ctx) {
              return reject(new Error("Could not get canvas context"));
           }
           ctx.drawImage(img, 0, 0, width, height);
           
           const mimeType = file.type === 'image/jpeg' || file.type === 'image/jpg' ? 'image/jpeg' : 'image/png';
           const dataUrl = canvas.toDataURL(mimeType, 0.9);
           const base64 = dataUrl.split(',')[1];
           
           if (!base64) {
             return reject(new Error("Failed to process image data."));
           }
           resolve({ base64, mimeType, width: canvas.width, height: canvas.height });
        };
        img.onerror = () => reject(new Error("Failed to load image for processing."));
        img.src = readerEvent.target?.result as string;
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(file);
    } else {
      return reject(new Error('Unsupported file type. Please upload an image (PNG, JPG, WEBP) or Sony RAW (ARW).'));
    }
  });
};

export const drawImageWithMarkers = (imageFile: ImageFile, markerPositions: { x: number; y: number }[]): Promise<ImageFile> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        return reject(new Error('Could not get canvas context.'));
      }

      ctx.drawImage(img, 0, 0);

      for (const markerPosition of markerPositions) {
        const markerX = markerPosition.x * img.width;
        const markerY = markerPosition.y * img.height;
        const markerRadius = Math.max(10, Math.min(img.width, img.height) * 0.015);

        ctx.beginPath();
        ctx.arc(markerX, markerY, markerRadius, 0, 2 * Math.PI, false);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.6)'; // Cyan
        ctx.fill();
        ctx.lineWidth = Math.max(1, markerRadius * 0.1);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.stroke();
      }

      const dataUrl = canvas.toDataURL(imageFile.mimeType);
      const base64 = dataUrl.split(',')[1];
      if (!base64) {
        return reject(new Error("Failed to read base64 data from canvas."));
      }
      resolve({ 
        base64, 
        mimeType: imageFile.mimeType, 
        width: canvas.width, 
        height: canvas.height 
      });
    };
    img.onerror = (error) => reject(error);
    img.src = `data:${imageFile.mimeType};base64,${imageFile.base64}`;
  });
};

export const drawImageWithLines = (imageFile: ImageFile, markerZones: { x: number; y: number }[][], showNumbers: boolean = false): Promise<ImageFile> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        return reject(new Error('Could not get canvas context.'));
      }

      ctx.drawImage(img, 0, 0);

      const lineWidth = Math.max(2, Math.min(img.width, img.height) * 0.003); // Thinner line
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = 'rgba(34, 211, 238, 1)'; // Solid Cyan
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      markerZones.forEach((markerPositions, idx) => {
        if (markerPositions.length > 1) {
            ctx.beginPath();
            const startX = markerPositions[0].x * img.width;
            const startY = markerPositions[0].y * img.height;
            ctx.moveTo(startX, startY);

            for (let i = 1; i < markerPositions.length; i++) {
              const pointX = markerPositions[i].x * img.width;
              const pointY = markerPositions[i].y * img.height;
              ctx.lineTo(pointX, pointY);
            }
            
            if (markerPositions.length > 2) {
               ctx.closePath();
               ctx.fillStyle = 'rgba(34, 211, 238, 0.3)';
               ctx.fill();
            }
            
            ctx.stroke();

            if (showNumbers) {
              const labelSize = Math.max(24, Math.min(img.width, img.height) * 0.03);
              ctx.fillStyle = '#22d3ee';
              ctx.beginPath();
              ctx.arc(startX, startY, labelSize / 2, 0, 2 * Math.PI);
              ctx.fill();
              ctx.fillStyle = 'white';
              ctx.font = `bold ${labelSize * 0.6}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText((idx + 1).toString(), startX, startY);
            }
        }
      });

      const dataUrl = canvas.toDataURL(imageFile.mimeType);
      const base64 = dataUrl.split(',')[1];
      if (!base64) {
        return reject(new Error("Failed to read base64 data from canvas."));
      }
      resolve({ 
        base64, 
        mimeType: imageFile.mimeType, 
        width: canvas.width, 
        height: canvas.height 
      });
    };
    img.onerror = (error) => reject(error);
    img.src = `data:${imageFile.mimeType};base64,${imageFile.base64}`;
  });
};

/**
 * Draws custom arrows AND View Cones (FOV) on the image.
 * This is crucial for multi-view generation to force the AI to change perspective.
 */
export const drawImageWithArrows = (imageFile: ImageFile, arrows: { x: number; y: number }[][], specificIndex?: number): Promise<ImageFile> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Could not get canvas context.'));

      ctx.drawImage(img, 0, 0);

      const arrowColor = '#ef4444'; // Red-500
      const coneColor = 'rgba(255, 255, 0, 0.25)'; // Bright Yellow semi-transparent

      arrows.forEach((arrow, idx) => {
        if (specificIndex !== undefined && idx !== specificIndex) return;

        if (arrow.length === 2) {
          const x1 = arrow[0].x * img.width;
          const y1 = arrow[0].y * img.height;
          const x2 = arrow[1].x * img.width;
          const y2 = arrow[1].y * img.height;

          const angle = Math.atan2(y2 - y1, x2 - x1);

          // 1. Draw Massive FOV Cone (Flashlight Effect)
          const coneLength = Math.max(img.width, img.height);
          const fovHalfAngle = Math.PI / 5; // Approx 72 degrees total
          
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(
            x1 + coneLength * Math.cos(angle - fovHalfAngle),
            y1 + coneLength * Math.sin(angle - fovHalfAngle)
          );
          ctx.lineTo(
            x1 + coneLength * Math.cos(angle + fovHalfAngle),
            y1 + coneLength * Math.sin(angle + fovHalfAngle)
          );
          ctx.closePath();
          ctx.fillStyle = coneColor;
          ctx.fill();

          // 2. Draw Vector Line
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = arrowColor;
          ctx.lineWidth = Math.max(6, Math.min(img.width, img.height) * 0.015);
          ctx.stroke();

          // 3. Draw Arrow Head
          const headLength = Math.max(30, Math.min(img.width, img.height) * 0.05);
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - headLength * Math.cos(angle - Math.PI / 6), y2 - headLength * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(x2 - headLength * Math.cos(angle + Math.PI / 6), y2 - headLength * Math.sin(angle + Math.PI / 6));
          ctx.closePath();
          ctx.fillStyle = arrowColor;
          ctx.fill();

          // 4. Draw Camera Eye
          const radius = Math.max(20, Math.min(img.width, img.height) * 0.03);
          ctx.beginPath();
          ctx.arc(x1, y1, radius, 0, 2 * Math.PI);
          ctx.fillStyle = arrowColor;
          ctx.fill();
          ctx.strokeStyle = 'white';
          ctx.lineWidth = 4;
          ctx.stroke();

          // 5. Draw ID
          ctx.fillStyle = 'white';
          ctx.font = `bold ${radius * 1.2}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText((idx + 1).toString(), x1, y1);
        }
      });

      const dataUrl = canvas.toDataURL(imageFile.mimeType);
      const base64 = dataUrl.split(',')[1];
      resolve({ base64, mimeType: imageFile.mimeType, width: canvas.width, height: canvas.height });
    };
    img.onerror = reject;
    img.src = `data:${imageFile.mimeType};base64,${imageFile.base64}`;
  });
};

/**
 * Processes a PDF file into a single stitched image and an array of individual pages.
 * Note: Requires the pdfjs-dist library to be available globally.
 */
export const processPdfFile = async (file: File): Promise<{ stitched: ImageFile; pages: ImageFile[] }> => {
  const pdfjsLib = (window as any)['pdfjs-dist/build/pdf'] || (window as any).pdfjsLib;
  
  if (!pdfjsLib) {
    throw new Error("PDF.js library is not loaded. PDF processing is unavailable.");
  }

  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
  }

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages: ImageFile[] = [];
  
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error("Could not get canvas context");

  let totalHeight = 0;
  let maxWidth = 0;
  const renderings = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.5 });
    renderings.push({ page, viewport });
    totalHeight += viewport.height;
    maxWidth = Math.max(maxWidth, viewport.width);
  }

  const stitchedCanvas = document.createElement('canvas');
  stitchedCanvas.width = maxWidth;
  stitchedCanvas.height = totalHeight;
  const stitchedCtx = stitchedCanvas.getContext('2d');
  if (!stitchedCtx) throw new Error("Could not get stitched canvas context");
  
  let currentY = 0;
  for (const { page, viewport } of renderings) {
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    
    await page.render({ canvasContext: ctx, viewport }).promise;
    
    const base64 = canvas.toDataURL('image/png').split(',')[1];
    pages.push({ base64, mimeType: 'image/png', width: viewport.width, height: viewport.height });
    
    const offsetX = (maxWidth - viewport.width) / 2;
    stitchedCtx.drawImage(canvas, offsetX, currentY);
    currentY += viewport.height;
  }
  
  const stitchedBase64 = stitchedCanvas.toDataURL('image/png').split(',')[1];
  const stitched: ImageFile = { 
    base64: stitchedBase64, 
    mimeType: 'image/png', 
    width: maxWidth, 
    height: totalHeight 
  };

  return { stitched, pages };
};

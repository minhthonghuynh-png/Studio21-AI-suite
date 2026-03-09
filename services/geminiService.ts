
import { GoogleGenAI } from "@google/genai";
import type { ImageFile } from '../types';
import { getClosestGeminiAspectRatio } from '../utils/imageUtils';

export const getApiKey = () => process.env.API_KEY || "";

const cleanMarkdown = (text: string): string => {
  return text.replace(/```[a-z]*\n?/gi, '').replace(/```/g, '').trim();
};

const handleApiError = (error: any) => {
  console.error("Gemini API Error:", error);
  const msg = (error.message || JSON.stringify(error)).toLowerCase();
  
  if (msg.includes("429") || msg.includes("quota exceeded") || msg.includes("rate limit")) {
    throw new Error("QUOTA_EXCEEDED: You have reached the daily limit. Please wait or switch to a high-capacity API Key.");
  }

  if (msg.includes("403") || msg.includes("permission_denied") || msg.includes("billing") || msg.includes("quota")) {
    throw new Error("ACCESS DENIED (403): Please click 'Update Gemini 3 Key' at the top right to select a valid API key from a Google Cloud project with billing enabled.");
  }
  
  if (msg.includes("404") || msg.includes("not found")) {
    throw new Error("MODEL_NOT_FOUND: The Gemini 3 model was not found. Please try re-selecting your API key.");
  }

  if (msg.includes("400")) {
    throw new Error("BAD_REQUEST: The request was malformed. This usually happens if the configuration is unsupported for this model.");
  }

  throw new Error(error.message || "An unexpected error occurred.");
};

export const editImage = async (
  image: ImageFile, 
  prompt: string, 
  isPro: boolean = true, // Default to true as we are using Gemini 3 Pro
  resolution: "1K" | "2K" | "4K" = "1K",
  forcedAspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1",
  additionalImages: { label: string, image: ImageFile }[] = [],
  seed?: number
): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("No API key found.");

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // Standard and Pro both use Gemini 3 Pro for maximum quality
    const modelName = 'gemini-3-pro-image-preview';
      
    const targetAspectRatio = forcedAspectRatio || getClosestGeminiAspectRatio(image.width, image.height);
    
    const parts: any[] = [
      { inlineData: { data: image.base64, mimeType: image.mimeType } },
      { text: prompt }
    ];

    additionalImages.forEach((ref) => {
      parts.push({ text: `Reference image for ${ref.label}:` });
      parts.push({ inlineData: { data: ref.image.base64, mimeType: ref.image.mimeType } });
    });

    const imageConfig: any = {
      aspectRatio: targetAspectRatio,
      imageSize: resolution
    };
    
    const response = await ai.models.generateContent({
      model: modelName,
      contents: { parts },
      config: {
        temperature: 1,
        seed: seed,
        imageConfig: imageConfig
      } 
    });

    if (!maxOutputTokensResponse(response)) throw new Error("Empty response from AI.");

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
    throw new Error("No image data returned from Gemini 3.");
  } catch (error) {
    handleApiError(error);
    throw error;
  }
};

const maxOutputTokensResponse = (response: any) => response.candidates?.[0]?.content?.parts;

export const extractInteriorStyleDescription = async (image: ImageFile): Promise<string> => {
  if (!process.env.API_KEY) throw new Error("No API key found.");
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { data: image.base64, mimeType: image.mimeType } },
          { text: "ACT AS AN ARCHITECTURAL CRITIC. Describe this room in extreme detail for a 3D render engine. List: 1. Specific furniture models/materials. 2. Floor material and color. 3. Wall finish and lighting temperature. 4. Ceiling features. Keep it to a single high-density paragraph." }
        ]
      }
    });
    return response.text || "";
  } catch (error) {
    console.error("Style extraction failed", error);
    return "";
  }
};

export const analyzeRoomLayout = async (image: ImageFile, language: string = 'English'): Promise<string> => {
  if (!process.env.API_KEY) throw new Error("No API key found.");
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { data: image.base64, mimeType: image.mimeType } },
          { text: `ACT AS AN ARCHITECTURAL SPATIAL ENGINE. Analyze this floor plan image. Provide a concise, professional description of the room's spatial layout, defining key zones, flow, and primary features. The response MUST be in ${language}. Keep it under 60 words.` }
        ]
      }
    });
    return response.text || "";
  } catch (error) {
    console.error("Layout analysis failed", error);
    return "Failed to analyze layout.";
  }
};

export const generate3DFloorPlan = (
  image: ImageFile, 
  prompt: string, 
  isPro = true, 
  res: "1K"|"2K"|"4K" = "2K",
  options: { removeText?: boolean; addFurniture?: boolean; applyMaterials?: boolean; addCars?: boolean; vehicleLength?: number; colorMode?: 'color' | 'bw' } = {},
  additionalImages: { label: string, image: ImageFile }[] = [],
  aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1"
) => {
  const extrusionInstruction = " STYLE: Photorealistic 3D architectural rendering. EXTRUDE all walls to 2.7m height. ";
  const lightingInstruction = " LIGHTING: Soft ambient daylight, realistic shadows. ";
  
  let materialInstruction = "";
  if (options.colorMode === 'bw') {
    materialInstruction = " CLAY MODE: Use a clean, matte white clay-like finish for everything. No colors or textures. ";
  } else {
    materialInstruction = options.applyMaterials 
      ? " MATERIALS: Apply realistic textures and vibrant natural colors. " 
      : " CONCEPTUAL: Use a limited but colored palette. ";
  }

  let cleanupInstruction = options.removeText ? " TEXT REMOVAL: Do NOT include any text. " : "";
  let furnitureInstruction = options.addFurniture ? " VIRTUAL STAGING: Populate rooms with furniture. " : " NO FURNITURE: Show empty rooms. ";

  return editImage(image, prompt + extrusionInstruction + lightingInstruction + materialInstruction + cleanupInstruction + furnitureInstruction, isPro, res, aspectRatio, additionalImages);
};

export const generateJoinery3D = (
  image: ImageFile,
  prompt: string,
  style: string,
  isPro: boolean = true,
  res: "1K"|"2K"|"4K" = "1K",
  aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1"
) => {
  const technicalLock = ` STRICT GEOMETRY LOCK: Use Image 1 as a hard technical template. 
  Every line, cabinet division, and proportion in the drawing MUST be perfectly maintained in the 3D result. 
  STYLE: ${style}. 
  TEXTURE: High-definition material rendering. 
  LIGHTING: Studio-quality soft lighting to emphasize joinery details. 
  MANDATORY: Remove all 2D technical lines, dimensions, and text labels in the final photo. `;
  
  return editImage(image, prompt + technicalLock, isPro, res, aspectRatio);
};

export const generateCleanFloorPlan = (
  image: ImageFile, 
  prompt: string, 
  isPro = true, 
  res: "1K"|"2K"|"4K" = "1K",
  options: { 
    removeText?: boolean; 
    add2DFurniture?: boolean; 
    add2DCars?: boolean; 
    addTrees?: boolean;
    addGrass?: boolean;
    vegetationOpacity?: number;
    vehicleLength?: number; 
    colorMode?: 'color' | 'bw' 
  } = {},
  additionalImages: { label: string, image: ImageFile }[] = [],
  aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1"
) => {
  const colorInstruction = options.colorMode === 'bw'
    ? " STYLE: Technical 2D black and white floor plan. High-contrast black lines on white background. "
    : " STYLE: Color presentation 2D floor plan. Use colored fills for different floor materials. ";

  const detailInstruction = " FIDELITY: Maintain walls and openings exactly. ";
  
  let cleanupInstruction = options.removeText 
    ? " REMOVE TEXT: Do not include any room labels, dimensions, or annotations. " 
    : " KEEP TEXT: Preserve existing text labels. ";
    
  let furnitureInstruction = options.add2DFurniture 
    ? " 2D FURNITURE: Add standard architectural 2D symbols for furniture. " 
    : " NO FURNITURE: Do not add any furniture symbols. ";

  let vegInstruction = "";
  const opacityVal = options.vegetationOpacity !== undefined ? options.vegetationOpacity : 100;
  if (options.addTrees) {
    vegInstruction += ` 2D PLANTS: Add technical 2D top-down plant/tree symbols in rooms or voids at ${opacityVal}% opacity. `;
  }
  if (options.addGrass) {
    vegInstruction += ` 2D GRASS: Add technical green lawn/grass fills to exterior terrace or garden areas at ${opacityVal}% opacity. `;
  }

  let carInstruction = "";
  if (options.add2DCars) {
    const hasRef = additionalImages.some(img => img.label.includes("VEHICLE_ASSET"));
    carInstruction = hasRef 
      ? ` VEHICLE_PLACEMENT: Place vehicle asset.${options.colorMode === 'bw' ? ' Convert to technical B&W symbol.' : ''} `
      : " 2D VEHICLES: Place technical symbols. ";
  }

  return editImage(image, prompt + colorInstruction + detailInstruction + cleanupInstruction + furnitureInstruction + vegInstruction + carInstruction, isPro, res, aspectRatio, additionalImages);
};

export const generate2DSitePlan = (
  image: ImageFile, 
  prompt: string, 
  isPro = true, 
  res: "1K"|"2K"|"4K" = "1K",
  options: { 
    removeText?: boolean; 
    addTrees?: boolean; 
    addGrass?: boolean;
    vegetationOpacity?: number; 
    addCars?: boolean; 
    vehicleLength?: number; 
    colorMode?: 'color' | 'bw' 
  } = {},
  additionalImages: { label: string, image: ImageFile }[] = [],
  aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1"
) => {
  const colorInstruction = options.colorMode === 'bw'
    ? " STYLE: Technical 2D black and white architectural site plan. Pure black lines on white background. No colors or greyscale shading. "
    : " STYLE: Professional color 2D architectural site plan presentation. Use natural greens for vegetation, blue for water, and realistic material colors for paving. ";

  const detailInstruction = " FIDELITY: Maintain property boundaries, driveways, and building footprints exactly. ";
  
  let cleanupInstruction = options.removeText 
    ? " REMOVE TEXT: Do not include any labels or site notes. " 
    : " KEEP TEXT: Preserve existing text labels. ";
    
  let vegInstruction = "";
  const opacityVal = options.vegetationOpacity !== undefined ? options.vegetationOpacity : 100;
  
  if (options.addTrees) {
    vegInstruction += ` 2D TREES: Add standard architectural top-down symbols for trees and shrubs at ${opacityVal}% opacity. `;
  }
  if (options.addGrass) {
    vegInstruction += ` 2D GRASS: Add realistic green grass textures or lawn fills for open site areas at ${opacityVal}% opacity. `;
  }
  if (!options.addTrees && !options.addGrass) {
    vegInstruction = " NO VEGETATION: Do not add any extra plant or grass symbols. ";
  }

  let carInstruction = "";
  if (options.addCars) {
    const hasRef = additionalImages.some(img => img.label.includes("VEHICLE_ASSET"));
    const scaleInfo = options.vehicleLength ? ` SCALE: The car in 'VEHICLE_ASSET' should be scaled to exactly ${options.vehicleLength} meters long in the site plan. ` : "";
    carInstruction = hasRef 
      ? ` VEHICLE_PLACEMENT: Place the exact vehicle from the 'VEHICLE_ASSET' reference image into the driveway area.${scaleInfo} ${options.colorMode === 'bw' ? 'Convert it to a black and white technical symbol.' : 'Maintain its original photographic look and color.'} `
      : " 2D VEHICLES: Place technical top-down 2D symbols for generic sedans. ";
  }

  return editImage(image, prompt + colorInstruction + detailInstruction + cleanupInstruction + vegInstruction + carInstruction, isPro, res, aspectRatio, additionalImages);
};

export const generateAutoHDR = async (
  image: ImageFile,
  isPro: boolean = true,
  res: "1K"|"2K"|"4K" = "1K",
  aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1"
): Promise<string> => {
  const hdrPrompt = `
    ACT AS A PROFESSIONAL ARCHITECTURAL PHOTOGRAPHER AND RETOUCHER. 
    Task: Apply a high-end professional HDR enhancement to this interior photo.
    
    MANDATORY ENHANCEMENTS:
    1. BRIGHTNESS & CONTRAST: Optimize dynamic range. Recover blown-out windows (exterior view) and lift deep shadows while maintaining natural contrast.
    2. COLOR CORRECTION & WHITE BALANCE: Fix color casts. Ensure whites are neutral and colors are vibrant yet realistic.
    3. IMAGE SHARPENING: Enhance fine details and textures (wood grain, fabric, masonry) without adding noise or halos.
    4. LENS CORRECTION: Fix lens distortion (barrel/pincushion). Remove chromatic aberration.
    5. CLEANUP: Perform lens spot removal and sensor dust cleanup. Remove minor distracting artifacts.
    6. GEOMETRY: Perform precise vertical and horizontal straightening. Ensure all vertical lines (walls, door frames) are perfectly parallel to the image edges.
    7. LIGHTING: Balance ambient and artificial light for a bright, airy, and inviting atmosphere.
    
    STYLE: Premium real estate photography, magazine-quality, clean, and perfectly aligned.
  `;
  
  return editImage(image, hdrPrompt, isPro, res, aspectRatio);
};

export const generateFlambientBlend = async (
  ambientImage: ImageFile,
  flashImage: ImageFile,
  isPro: boolean = true,
  res: "1K"|"2K"|"4K" = "1K",
  aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1"
): Promise<string> => {
  const flambientPrompt = `
    ACT AS A MASTER REAL ESTATE PHOTO EDITOR. 
    Task: Blend these two images using the "Flambient" technique.
    
    INPUTS:
    - Image 1: Ambient light exposure (natural shadows, window views).
    - Image 2: Flash exposure (accurate colors, crisp details).
    
    MANDATORY REQUIREMENTS:
    1. COLOR ACCURACY: Use the flash exposure (Image 2) to correct color casts and ensure accurate white balance.
    2. SHADOWS & DEPTH: Use the ambient exposure (Image 1) to maintain natural shadows and a realistic atmosphere.
    3. WINDOW PULLS: Ensure windows are perfectly exposed, showing the exterior view clearly (likely from the ambient exposure).
    4. CLARITY: Combine the sharpness of the flash with the soft lighting of the ambient.
    5. GEOMETRY: Ensure the final image is perfectly straightened (verticals and horizontals).
    
    STYLE: High-end, professional real estate photography. Clean, bright, and perfectly balanced.
  `;
  
  return editImage(ambientImage, flambientPrompt, isPro, res, aspectRatio, [
    { label: "Flash Exposure", image: flashImage }
  ]);
};

export const generateMap3D = (image: ImageFile, prompt: string, isPro = true, res: "1K"|"2K"|"4K" = "1K", aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1") => editImage(image, prompt, isPro, res, aspectRatio);
export const generatePanoramicView = (image: ImageFile, prompt: string, isPro = true, res: "1K"|"2K"|"4K" = "1K", aspectRatio: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1" = "16:9") => editImage(image, prompt, isPro, res, aspectRatio);
export const extractVectorSVG = async (image: ImageFile, thickness: '100mm' | '200mm' = '100mm'): Promise<string> => {
  if (!process.env.API_KEY) throw new Error("No API key found.");

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          { inlineData: { data: image.base64, mimeType: image.mimeType } },
          { text: `ACT AS AN ARCHITECTURAL VECTOR ENGINE. Task: Convert this floor plan into a professional SVG.` },
        ],
      },
      config: { 
        temperature: 0,
        thinkingConfig: { thinkingBudget: 32768 } 
      }
    });
    
    return cleanMarkdown(response.text || "");
  } catch (error) {
    handleApiError(error);
    throw error;
  }
};

export const extractLandscapeDescription = async (image: ImageFile): Promise<string> => {
  if (!process.env.API_KEY) throw new Error("No API key found.");
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const resp = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts: [{ inlineData: { data: image.base64, mimeType: image.mimeType } }, { text: "Describe this landscape for a design prompt." }] }
  });
  return resp.text || "";
};

export const extractFurnitureDescription = async (image: ImageFile): Promise<string> => {
  if (!process.env.API_KEY) throw new Error("No API key found.");
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const resp = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts: [{ inlineData: { data: image.base64, mimeType: image.mimeType } }, { text: "Describe the furniture and orientation relative to vector A-B." }] }
  });
  return resp.text || "";
};

export const analyzeDrawing = async (image: ImageFile, checklist: string): Promise<string> => {
  if (!process.env.API_KEY) throw new Error("No API key found.");
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const resp = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: { parts: [{ inlineData: { data: image.base64, mimeType: image.mimeType } }, { text: `Analyze drawing: ${checklist}` }] }
  });
  return resp.text || "";
};

export const translateText = async (text: string, lang: string): Promise<string> => {
  if (!process.env.API_KEY) throw new Error("No API key found.");
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const resp = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Translate to ${lang}: ${text}`
  });
  return resp.text || "";
};

export const API_KEY = getApiKey();

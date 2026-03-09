
import { supabase, isSupabaseConfigured } from './supabaseClient';

/**
 * Storage Service
 * Manages cloud persistence (Supabase) with a local browser fallback.
 */

export interface SavedProject {
  id?: string;
  image_url: string;
  prompt: string;
  timestamp: number;
  category?: string;
}

/**
 * Helper: Convert base64 string to Blob for Cloud Storage.
 */
const base64ToBlob = (base64: string): Blob => {
  const parts = base64.split(';base64,');
  const mime = parts[0].split(':')[1];
  const byteCharacters = atob(parts[1]);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mime });
};

/**
 * Saves a result image and metadata to Cloud (Storage + DB).
 */
export const saveProjectToCloud = async (base64Image: string, prompt: string, category: string = 'general') => {
  if (!isSupabaseConfigured() || !supabase) {
    // Fallback to LocalStorage
    const projectData = {
      id: Math.random().toString(36).substr(2, 9),
      image_url: base64Image,
      prompt,
      timestamp: Date.now(),
      category
    };
    const local = JSON.parse(localStorage.getItem('studio21_projects') || '[]');
    local.unshift(projectData);
    localStorage.setItem('studio21_projects', JSON.stringify(local.slice(0, 50)));
    return;
  }

  try {
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.png`;
    const blob = base64ToBlob(base64Image);

    // 1. Upload to Storage
    const { data: storageData, error: storageError } = await supabase.storage
      .from('projects')
      .upload(fileName, blob);

    if (storageError) throw storageError;

    // 2. Get Public URL
    const { data: publicUrlData } = supabase.storage
      .from('projects')
      .getPublicUrl(fileName);

    const publicUrl = publicUrlData.publicUrl;

    // 3. Save to Database
    const { error: dbError } = await supabase
      .from('projects')
      .insert([
        { 
          image_url: publicUrl, 
          prompt, 
          category,
          created_at: new Date().toISOString()
        }
      ]);

    if (dbError) throw dbError;
    console.log("Project synced successfully.");
  } catch (error) {
    console.error("Cloud Save Error:", error);
  }
};

/**
 * Subscribes to saved projects.
 */
export const subscribeToProjects = (callback: (projects: SavedProject[]) => void) => {
  if (!isSupabaseConfigured() || !supabase) {
    const local = JSON.parse(localStorage.getItem('studio21_projects') || '[]');
    callback(local);
    return () => {};
  }

  // Initial Fetch
  supabase
    .from('projects')
    .select('*')
    .order('created_at', { ascending: false })
    .then(({ data }) => {
      if (data) callback(data as any);
    });

  // Realtime Subscription
  const channel = supabase
    .channel('projects-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, (payload) => {
       supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false })
        .then(({ data }) => {
          if (data) callback(data as any);
        });
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};

/**
 * Saves a material asset to the cloud or local palette.
 */
export const saveMaterialToCloud = async (name: string, base64Image?: string) => {
  if (!isSupabaseConfigured() || !supabase) {
    const local = JSON.parse(localStorage.getItem('studio21_materials') || '[]');
    if (!local.find((m: any) => m.name === name)) {
      local.push({ name, image_url: base64Image });
      localStorage.setItem('studio21_materials', JSON.stringify(local));
    }
    return;
  }

  try {
    let publicUrl = null;
    if (base64Image) {
      const fileName = `mat-${Date.now()}.png`;
      const { data } = await supabase.storage.from('projects').upload(fileName, base64ToBlob(base64Image));
      if (data) publicUrl = supabase.storage.from('projects').getPublicUrl(fileName).data.publicUrl;
    }

    await supabase.from('materials').insert([{ name, image_url: publicUrl }]);
  } catch (err) {
    console.error("Material save failed", err);
  }
};

/**
 * Subscribes to the material palette.
 */
export const subscribeToMaterials = (callback: (materials: any[]) => void) => {
  if (!isSupabaseConfigured() || !supabase) {
    const local = JSON.parse(localStorage.getItem('studio21_materials') || '[]');
    callback(local);
    return () => {};
  }

  supabase.from('materials').select('*').then(({ data }) => {
    if (data) callback(data);
  });

  const channel = supabase
    .channel('materials-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'materials' }, () => {
       supabase.from('materials').select('*').then(({ data }) => {
        if (data) callback(data);
      });
    })
    .subscribe();

  return () => supabase.removeChannel(channel);
};

export const checkCloudConnection = () => isSupabaseConfigured();

import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from './supabase';

const BUCKET = 'receipts';

export interface PickedImage {
  base64: string;
  mimeType: string;
  extension: string;
}

// Opens the native image picker (camera roll). Returns null if the user cancels.
export async function pickReceiptImage(): Promise<PickedImage | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Photo library permission was not granted');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.7,
    base64: true,
  });

  if (result.canceled || !result.assets?.[0]?.base64) return null;

  const asset = result.assets[0];
  const mimeType = asset.mimeType ?? 'image/jpeg';
  const extension = mimeType.includes('png') ? 'png' : 'jpg';

  return { base64: asset.base64, mimeType, extension };
}

// Uploads to receipts/<user_id>/<investment_id>.<ext> — overwrites any previous receipt
// for this investment. Returns the storage path to save on the investment row.
export async function uploadReceipt(userId: string, investmentId: string, image: PickedImage): Promise<string> {
  const path = `${userId}/${investmentId}.${image.extension}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, decode(image.base64), {
      contentType: image.mimeType,
      upsert: true,
    });
  if (error) throw new Error(error.message);
  return path;
}

// Receipts are private, so viewing requires a short-lived signed URL rather than a public one.
export async function getReceiptSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 10); // 10 minutes
  if (error || !data?.signedUrl) throw new Error(error?.message ?? 'Could not load receipt');
  return data.signedUrl;
}

export async function deleteReceipt(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}

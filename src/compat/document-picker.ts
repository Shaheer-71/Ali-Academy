// Drop-in replacement for expo-document-picker's getDocumentAsync(), backed by
// @react-native-documents/picker (react-native-document-picker's unmaintained
// build broke against RN 0.81's bridge API — this is its actively-maintained
// successor). Normalizes the result to the same
// { canceled, assets: [{ uri, name, mimeType, size }] } shape the app expects.
import { pick, keepLocalCopy, isErrorWithCode, errorCodes, types } from '@react-native-documents/picker';

type ExpoDocumentAsset = {
  uri: string;
  name: string;
  mimeType?: string;
  size?: number | null;
};

type ExpoDocumentResult =
  | { canceled: true; assets: null }
  | { canceled: false; assets: ExpoDocumentAsset[] };

const MIME_TYPE_MAP: Record<string, string> = {
  'application/pdf': types.pdf,
  'video/*': types.video,
  'image/*': types.images,
};

function toPickerTypes(expoTypes: string | string[] | undefined): string[] {
  if (!expoTypes) return [types.allFiles];
  const list = Array.isArray(expoTypes) ? expoTypes : [expoTypes];
  return list.map(t => MIME_TYPE_MAP[t] ?? t);
}

export async function getDocumentAsync(options?: {
  type?: string | string[];
  copyToCacheDirectory?: boolean;
}): Promise<ExpoDocumentResult> {
  try {
    const results = await pick({ type: toPickerTypes(options?.type) });
    const picked = results[0];
    if (!picked) return { canceled: true, assets: null };

    let uri = picked.uri;
    if (options?.copyToCacheDirectory !== false) {
      try {
        const [copy] = await keepLocalCopy({
          files: [{ uri: picked.uri, fileName: picked.name ?? 'file' }],
          destination: 'cachesDirectory',
        });
        if (copy.status === 'success') uri = copy.localUri;
      } catch {
        // fall back to the original content:// / file:// uri
      }
    }

    const assets: ExpoDocumentAsset[] = [{
      uri,
      name: picked.name ?? 'file',
      mimeType: picked.type ?? undefined,
      size: picked.size,
    }];

    return { canceled: false, assets };
  } catch (error) {
    if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) {
      return { canceled: true, assets: null };
    }
    throw error;
  }
}

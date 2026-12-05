// Drop-in replacement for the two expo-file-system calls this app makes
// (documentDirectory + downloadAsync), backed by react-native-fs.
import RNFS from 'react-native-fs';

export const documentDirectory = `file://${RNFS.DocumentDirectoryPath}/`;

export async function downloadAsync(
  url: string,
  fileUri: string,
): Promise<{ status: number; uri: string }> {
  const localPath = fileUri.startsWith('file://') ? fileUri.slice('file://'.length) : fileUri;
  const result = await RNFS.downloadFile({ fromUrl: url, toFile: localPath }).promise;
  return { status: result.statusCode, uri: `file://${localPath}` };
}

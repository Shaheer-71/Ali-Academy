// Drop-in replacement for the expo-sharing calls this app makes
// (isAvailableAsync + shareAsync for both file URLs and plain text), backed
// by react-native-share.
import Share from 'react-native-share';

export async function isAvailableAsync(): Promise<boolean> {
  return true;
}

export async function shareAsync(
  urlOrMessage: string,
  options?: { dialogTitle?: string; mimeType?: string },
): Promise<void> {
  const isUrl = /^(https?:|file:|content:)/.test(urlOrMessage);
  await Share.open({
    ...(isUrl ? { url: urlOrMessage } : { message: urlOrMessage }),
    title: options?.dialogTitle,
    type: options?.mimeType,
    failOnCancel: false,
  });
}

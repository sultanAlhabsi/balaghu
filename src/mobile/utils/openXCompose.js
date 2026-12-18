import { Linking } from 'react-native';

export async function openXCompose(text) {
  const encodedText = encodeURIComponent(text);
  const composeUrl = `https://x.com/intent/tweet?text=${encodedText}`;

  await Linking.openURL(composeUrl);
}

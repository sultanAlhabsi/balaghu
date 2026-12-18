import { useFonts } from 'expo-font';
import { typography } from './typography';

export function useAppFonts() {
  const [fontsLoaded] = useFonts({
    [typography.fonts.quran]: require('../../../assets/fonts/AmiriQuran-Regular.ttf'),
    [typography.fonts.regular]: require('../../../assets/fonts/IBMPlexSansArabic-Regular.ttf'),
    [typography.fonts.semiBold]: require('../../../assets/fonts/IBMPlexSansArabic-SemiBold.ttf'),
    [typography.fonts.bold]: require('../../../assets/fonts/IBMPlexSansArabic-Bold.ttf'),
    [typography.fonts.icons]: require('../../../assets/fonts/BalaghuIcons.ttf'),
  });

  return fontsLoaded;
}

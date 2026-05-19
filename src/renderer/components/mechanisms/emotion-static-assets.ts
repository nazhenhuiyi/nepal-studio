import appleFrameImage from "@/assets/mechanisms/emotion-static/apple-frame.png";
import bandagedHeartImage from "@/assets/mechanisms/emotion-static/bandaged-heart.png";
import blueNightWaveImage from "@/assets/mechanisms/emotion-static/blue-night-wave.png";
import butterflyHeartImage from "@/assets/mechanisms/emotion-static/butterfly-heart.png";
import hourglassFlowerImage from "@/assets/mechanisms/emotion-static/hourglass-flower.png";
import seasideShellImage from "@/assets/mechanisms/emotion-static/seaside-shell.png";
import starCatCheerImage from "@/assets/mechanisms/emotion-static/star-cat-cheer.png";
import type { EmotionStaticVariantId } from "@shared/types";

export const emotionStaticImageSources: Record<EmotionStaticVariantId, string> = {
  "apple-frame": appleFrameImage,
  "bandaged-heart": bandagedHeartImage,
  "hourglass-flower": hourglassFlowerImage,
  "star-cat-cheer": starCatCheerImage,
  "blue-night-wave": blueNightWaveImage,
  "butterfly-heart": butterflyHeartImage,
  "seaside-shell": seasideShellImage,
};

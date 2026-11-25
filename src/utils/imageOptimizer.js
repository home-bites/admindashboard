/**
 * HomeBites Theme Studio — Advanced Client-Side Asset Compression & Optimization Engine
 *
 * Implements intelligent image resizing, format conversion (WebP/JPEG/PNG), aspect ratio
 * preservation, transparency preservation for logos/icons, and target size compression.
 */

export const ASSET_OPTIMIZATION_POLICIES = {
  logo: {
    category: 'Brand Logo',
    maxSizeKB: 150,
    maxWidth: 1024,
    maxHeight: 1024,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/png',
    preserveTransparency: true,
    initialQuality: 0.88,
    minQuality: 0.70,
  },
  icon: {
    category: 'App Launcher Icon',
    maxSizeKB: 150,
    maxWidth: 1024,
    maxHeight: 1024,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/png',
    preserveTransparency: true,
    initialQuality: 0.88,
    minQuality: 0.70,
  },
  heroBannerUrl: {
    category: 'Home Hero Banner',
    maxSizeKB: 300,
    maxWidth: 1600,
    maxHeight: 900,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/jpeg',
    preserveTransparency: false,
    initialQuality: 0.85,
    minQuality: 0.65,
  },
  authBackgroundUrl: {
    category: 'Authentication Artwork',
    maxSizeKB: 350,
    maxWidth: 1600,
    maxHeight: 1600,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/jpeg',
    preserveTransparency: false,
    initialQuality: 0.85,
    minQuality: 0.65,
  },
  splashBackgroundUrl: {
    category: 'Splash Screen Image',
    maxSizeKB: 350,
    maxWidth: 1440,
    maxHeight: 2560,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/jpeg',
    preserveTransparency: false,
    initialQuality: 0.85,
    minQuality: 0.65,
  },
  promotionalBanner: {
    category: 'Promotional Banner',
    maxSizeKB: 250,
    maxWidth: 1600,
    maxHeight: 900,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/jpeg',
    preserveTransparency: false,
    initialQuality: 0.85,
    minQuality: 0.65,
  },
  categoryImage: {
    category: 'Category Image',
    maxSizeKB: 120,
    maxWidth: 512,
    maxHeight: 512,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/jpeg',
    preserveTransparency: false,
    initialQuality: 0.82,
    minQuality: 0.65,
  },
  dishThumbnail: {
    category: 'Dish Thumbnail',
    maxSizeKB: 100,
    maxWidth: 512,
    maxHeight: 512,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/jpeg',
    preserveTransparency: false,
    initialQuality: 0.82,
    minQuality: 0.65,
  },
  dishDetail: {
    category: 'Dish Detail Photo',
    maxSizeKB: 250,
    maxWidth: 1200,
    maxHeight: 1200,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/jpeg',
    preserveTransparency: false,
    initialQuality: 0.85,
    minQuality: 0.65,
  },
  subscriptionPlan: {
    category: 'Subscription Plan Image',
    maxSizeKB: 250,
    maxWidth: 1200,
    maxHeight: 1200,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/jpeg',
    preserveTransparency: false,
    initialQuality: 0.85,
    minQuality: 0.65,
  },
  default: {
    category: 'General Graphic Asset',
    maxSizeKB: 400,
    maxWidth: 1600,
    maxHeight: 1600,
    preferredFormat: 'image/webp',
    fallbackFormat: 'image/jpeg',
    preserveTransparency: false,
    initialQuality: 0.85,
    minQuality: 0.65,
  },
};

/**
 * Resolves the appropriate policy for a given field key.
 */
export function getPolicyForField(fieldKey) {
  if (ASSET_OPTIMIZATION_POLICIES[fieldKey]) {
    return ASSET_OPTIMIZATION_POLICIES[fieldKey];
  }
  const lower = String(fieldKey || '').toLowerCase();
  if (lower.includes('logo')) return ASSET_OPTIMIZATION_POLICIES.logo;
  if (lower.includes('icon')) return ASSET_OPTIMIZATION_POLICIES.icon;
  if (lower.includes('hero') || lower.includes('banner')) return ASSET_OPTIMIZATION_POLICIES.heroBannerUrl;
  if (lower.includes('auth')) return ASSET_OPTIMIZATION_POLICIES.authBackgroundUrl;
  if (lower.includes('splash')) return ASSET_OPTIMIZATION_POLICIES.splashBackgroundUrl;
  if (lower.includes('category')) return ASSET_OPTIMIZATION_POLICIES.categoryImage;
  if (lower.includes('dish') || lower.includes('menu')) return ASSET_OPTIMIZATION_POLICIES.dishDetail;
  if (lower.includes('sub') || lower.includes('plan')) return ASSET_OPTIMIZATION_POLICIES.subscriptionPlan;
  return ASSET_OPTIMIZATION_POLICIES.default;
}

/**
 * Formats bytes into a human-readable string.
 */
export function formatBytes(bytes, decimals = 1) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

/**
 * Loads an image from a File or Blob into an HTMLImageElement.
 */
function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(new Error(`Failed to decode image: ${err?.message || 'Unsupported format'}`));
    };
    img.src = url;
  });
}

/**
 * Checks if a PNG image contains transparency.
 */
function hasTransparency(ctx, width, height) {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) return true;
    }
  } catch (_) {
    // Cross-origin or tainted canvas fallback
  }
  return false;
}

/**
 * Canvas to Blob helper wrapped in Promise.
 */
function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Core image compression and optimization function.
 *
 * @param {File|Blob} file - The raw input file from input or drag-and-drop.
 * @param {string} fieldKey - The field name (e.g. 'heroBannerUrl', 'logo', 'splashBackgroundUrl').
 * @returns {Promise<OptimizationResult>}
 */
export async function optimizeImage(file, fieldKey = 'default') {
  if (!file) throw new Error('No file provided for optimization');

  const policy = getPolicyForField(fieldKey);
  const originalSize = file.size;

  // Video or animated GIF bypasses canvas compression
  if (file.type === 'video/mp4' || file.name?.toLowerCase().endsWith('.mp4')) {
    return {
      optimizedFile: file,
      optimizedBlob: file,
      originalSize,
      optimizedSize: originalSize,
      savingsPercent: 0,
      originalDimensions: { width: 0, height: 0 },
      optimizedDimensions: { width: 0, height: 0 },
      format: 'video/mp4',
      policy,
      isCompliant: originalSize <= 5 * 1024 * 1024,
      previewUrl: URL.createObjectURL(file),
      originalPreviewUrl: URL.createObjectURL(file),
    };
  }

  // Load image to read dimensions
  const img = await loadImageFromFile(file);
  const origWidth = img.naturalWidth || img.width;
  const origHeight = img.naturalHeight || img.height;

  // Calculate target dimensions maintaining aspect ratio
  let targetWidth = origWidth;
  let targetHeight = origHeight;

  if (targetWidth > policy.maxWidth || targetHeight > policy.maxHeight) {
    const ratio = Math.min(policy.maxWidth / targetWidth, policy.maxHeight / targetHeight);
    targetWidth = Math.round(targetWidth * ratio);
    targetHeight = Math.round(targetHeight * ratio);
  }

  // Create canvas and draw image
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');

  // Use high-quality smoothing
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Check transparency
  const isTransparent = policy.preserveTransparency && hasTransparency(ctx, targetWidth, targetHeight);

  // Determine output format
  let outputFormat = policy.preferredFormat;
  if (isTransparent) {
    outputFormat = 'image/webp'; // WebP supports transparency with much smaller footprint than PNG
  }

  // Iterative compression loop to meet policy.maxSizeKB
  const targetMaxBytes = policy.maxSizeKB * 1024;
  let currentQuality = policy.initialQuality;
  let bestBlob = null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const blob = await canvasToBlob(canvas, outputFormat, currentQuality);
    if (!blob) break;

    bestBlob = blob;
    if (blob.size <= targetMaxBytes || currentQuality <= policy.minQuality) {
      break;
    }

    // Step down quality
    currentQuality = Math.max(policy.minQuality, currentQuality - 0.08);
  }

  // If still oversized and not transparent, fallback to smaller dimensions if needed
  if (bestBlob && bestBlob.size > targetMaxBytes && targetWidth > 640) {
    const reducedWidth = Math.round(targetWidth * 0.8);
    const reducedHeight = Math.round(targetHeight * 0.8);
    canvas.width = reducedWidth;
    canvas.height = reducedHeight;
    ctx.drawImage(img, 0, 0, reducedWidth, reducedHeight);
    const smallerBlob = await canvasToBlob(canvas, outputFormat, policy.minQuality);
    if (smallerBlob && smallerBlob.size < bestBlob.size) {
      bestBlob = smallerBlob;
      targetWidth = reducedWidth;
      targetHeight = reducedHeight;
    }
  }

  const finalBlob = bestBlob || file;
  const optimizedSize = finalBlob.size;
  const savingsBytes = Math.max(0, originalSize - optimizedSize);
  const savingsPercent = originalSize > 0 ? ((savingsBytes / originalSize) * 100).toFixed(1) : '0.0';

  // Create sanitized optimized File
  const originalExtension = file.name.split('.').pop() || 'jpg';
  const newExtension = outputFormat === 'image/webp' ? 'webp' : (outputFormat === 'image/png' ? 'png' : 'jpg');
  const baseName = file.name.substring(0, file.name.lastIndexOf('.')) || 'asset';
  const optimizedFileName = `${baseName}_opt.${newExtension}`;

  const optimizedFile = new File([finalBlob], optimizedFileName, {
    type: outputFormat,
    lastModified: Date.now(),
  });

  return {
    optimizedFile,
    optimizedBlob: finalBlob,
    originalFile: file,
    originalSize,
    optimizedSize,
    savingsBytes,
    savingsPercent,
    originalDimensions: { width: origWidth, height: origHeight },
    optimizedDimensions: { width: targetWidth, height: targetHeight },
    format: outputFormat,
    policy,
    isCompliant: optimizedSize <= targetMaxBytes,
    previewUrl: URL.createObjectURL(finalBlob),
    originalPreviewUrl: URL.createObjectURL(file),
  };
}

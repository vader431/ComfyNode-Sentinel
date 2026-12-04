import fs from 'fs';
import path from 'path';
import type { BaseModelFamily, ModelCategory } from '@/types';

const MAX_SAFETENSORS_HEADER_BYTES = 512 * 1024;
const MAX_GGUF_SCAN_BYTES = 64 * 1024;

type SafetensorsTensorEntry = {
  dtype?: string;
  shape?: number[];
};

export type SafetensorsHeader = {
  __metadata__?: Record<string, string>;
  [tensorName: string]: SafetensorsTensorEntry | Record<string, string> | undefined;
};

/**
 * Reads ONLY the binary JSON header of a `.safetensors` file (first 8-byte uint64 length + JSON).
 * Returns `null` if the file is not a valid safetensors file or exceeds the 512 KB header cap.
 */
export function readSafetensorsHeader(filePath: string): SafetensorsHeader | null {
  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const lenBuf = Buffer.alloc(8);
    const bytesRead = fs.readSync(fd, lenBuf, 0, 8, 0);
    if (bytesRead < 8) return null;

    const headerLenBig = lenBuf.readBigUInt64LE(0);
    if (headerLenBig <= BigInt(2) || headerLenBig > BigInt(MAX_SAFETENSORS_HEADER_BYTES)) {
      return null;
    }

    const headerLen = Number(headerLenBig);
    const headerBuf = Buffer.alloc(headerLen);
    const jsonBytes = fs.readSync(fd, headerBuf, 0, headerLen, 8);
    if (jsonBytes < headerLen) return null;

    const parsed = JSON.parse(headerBuf.toString('utf-8')) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as SafetensorsHeader;
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
  }
}

function classifyArchString(text: string): BaseModelFamily | null {
  const lower = text.toLowerCase();
  if (lower.includes('qwen')) return 'Qwen';
  if (lower.includes('hunyuan')) return 'HunyuanVideo';
  if (/\bwan[\s_.-]?2/i.test(lower) || lower.includes('wanx') || lower.includes('wan_video')) {
    return 'Wan2.1';
  }
  if (lower.includes('flux') || lower.includes('chroma')) return 'Flux.1';
  if (lower.includes('sd3')) return 'SD3';
  if (
    lower.includes('sdxl') ||
    lower.includes('pony') ||
    lower.includes('illustrious') ||
    lower.includes('noobai') ||
    /(?:^|[^a-z0-9])xl(?:[^a-z0-9]|$)/i.test(lower)
  ) {
    return 'SDXL';
  }
  if (/\bsd[\s_.-]?2/i.test(lower) || /\bv2[-_. ]?1\b/i.test(lower)) return 'SD2.1';
  if (/\bsd[\s_.-]?1/i.test(lower) || /\bv1[-_. ]?5\b/i.test(lower) || lower.includes('sd15')) {
    return 'SD1.5';
  }
  return null;
}

/**
 * Classifies a parsed `.safetensors` header using `__metadata__` and tensor key/shape signatures.
 */
export function classifySafetensorsHeader(header: SafetensorsHeader): BaseModelFamily | null {
  const meta = header.__metadata__;
  if (meta && typeof meta === 'object') {
    const metaText = [
      meta['modelspec.architecture'],
      meta['modelspec.title'],
      meta['ss_base_model_version'],
      meta['ss_sd_model_name'],
      meta['ss_network_module'],
      meta['architecture'],
    ]
      .filter((v): v is string => typeof v === 'string' && v.length > 0)
      .join(' ');
    if (metaText) {
      const fromMeta = classifyArchString(metaText);
      if (fromMeta) return fromMeta;
    }
  }

  const keys = Object.keys(header).filter((k) => k !== '__metadata__');
  if (keys.length === 0) return null;

  let hasDoubleBlocks = false;
  let hasSingleBlocks = false;
  let hasHunyuanTxtRefiner = false;
  let hasJointBlocks = false;
  let hasWanBlocks = false;
  let hasQwenMod = false;
  let hasSdxlConditioner = false;
  let hasLoraTe1 = false;
  let hasLoraTe2 = false;
  let hasLoraTeSingle = false;
  let hasLoraFlux = false;

  for (const key of keys) {
    if (key.includes('txt_in.individual_token_refiner')) hasHunyuanTxtRefiner = true;
    if (key.includes('double_blocks.')) hasDoubleBlocks = true;
    if (key.includes('single_blocks.')) hasSingleBlocks = true;
    if (key.includes('joint_blocks.')) hasJointBlocks = true;
    if (
      (key.includes('blocks.0.cross_attn.') || key.includes('text_embedding.')) &&
      (key.includes('patch_embedding.') || key.includes('modulation'))
    ) {
      hasWanBlocks = true;
    }
    if (
      (key.includes('transformer_blocks.') && key.includes('img_mod.')) ||
      (key.includes('transformer_blocks.') && key.includes('txt_mod.')) ||
      key.includes('lora_unet_transformer_blocks_')
    ) {
      hasQwenMod = true;
    }
    if (key.startsWith('conditioner.embedders.1.')) hasSdxlConditioner = true;
    if (key.startsWith('lora_te1_')) hasLoraTe1 = true;
    if (key.startsWith('lora_te2_')) hasLoraTe2 = true;
    if (key.startsWith('lora_te_text_model_')) hasLoraTeSingle = true;
    if (key.startsWith('lora_unet_double_blocks_') || key.startsWith('lora_unet_single_blocks_')) {
      hasLoraFlux = true;
    }

    // Check cross-attention K projection or label_emb shape
    if (key.endsWith('attn2.to_k.weight')) {
      const entry = header[key] as SafetensorsTensorEntry | undefined;
      const ctxDim = Array.isArray(entry?.shape) ? entry.shape[1] : undefined;
      if (ctxDim === 2048) return 'SDXL';
      if (ctxDim === 1024) return 'SD2.1';
      if (ctxDim === 768) return 'SD1.5';
    }
    if (key.endsWith('label_emb.0.0.weight')) {
      const entry = header[key] as SafetensorsTensorEntry | undefined;
      const embDim = Array.isArray(entry?.shape) ? entry.shape[1] : undefined;
      if (embDim === 2816) return 'SDXL';
    }
  }

  if (hasQwenMod) return 'Qwen';
  if (hasHunyuanTxtRefiner) return 'HunyuanVideo';
  if (hasDoubleBlocks || hasSingleBlocks || hasLoraFlux) return 'Flux.1';
  if (hasWanBlocks) return 'Wan2.1';
  if (hasJointBlocks) return 'SD3';
  if (hasSdxlConditioner || (hasLoraTe1 && hasLoraTe2)) return 'SDXL';
  if (hasLoraTeSingle && !hasLoraTe2) return 'SD1.5';

  return null;
}

/**
 * Inspects the first 64 KB of a `.gguf` file for architecture metadata strings.
 */
export function readGgufArchitecture(filePath: string): BaseModelFamily | null {
  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(MAX_GGUF_SCAN_BYTES);
    const bytesRead = fs.readSync(fd, buf, 0, MAX_GGUF_SCAN_BYTES, 0);
    if (bytesRead < 16 || buf.toString('ascii', 0, 4) !== 'GGUF') return null;

    // Extract printable ASCII text from the GGUF metadata region
    const text = buf.subarray(0, bytesRead).toString('latin1').replace(/[^\x20-\x7e]+/g, ' ');
    return classifyArchString(text);
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
  }
}

/**
 * Infers a model's architecture from filename and relative path heuristics.
 */
export function inferBaseModelFromPath(
  fileName: string,
  relativePath: string,
  category?: ModelCategory
): BaseModelFamily {
  const combined = `${fileName} ${relativePath}`;
  const lower = combined.toLowerCase();

  // Qwen family (Qwen-Image, Qwen-Image-Edit-2509 / 2512, Qwen2.5-VL, Qwen3)
  if (
    lower.includes('qwen') ||
    /(?:^|[^a-z0-9])(2509|2512)(?:[^a-z0-9]|$)/.test(lower)
  ) {
    return 'Qwen';
  }

  // Wan video family (Wan2.1, Wan2.2, wan_t2v, wan-i2v)
  if (
    /(?:^|[^a-z0-9])wan[\s_.-]?2(?:\.[12])?(?:[^a-z0-9]|$)/i.test(lower) ||
    lower.includes('wan_t2v') ||
    lower.includes('wan_i2v') ||
    lower.includes('wan-t2v') ||
    lower.includes('wan-i2v')
  ) {
    return 'Wan2.1';
  }

  if (lower.includes('hunyuan')) return 'HunyuanVideo';
  if (lower.includes('flux') || lower.includes('chroma')) return 'Flux.1';
  if (lower.includes('sd3')) return 'SD3';

  if (
    lower.includes('sdxl') ||
    lower.includes('pony') ||
    lower.includes('illustrious') ||
    lower.includes('noobai') ||
    /v\d+xl/i.test(lower) ||
    /(?:^|[^a-z0-9])xl(?:[^a-z0-9]|$)/i.test(lower)
  ) {
    return 'SDXL';
  }

  if (
    lower.includes('sd21') ||
    lower.includes('sd2.1') ||
    lower.includes('sd_2') ||
    /(?:^|[^a-z0-9])v2[-_. ]?1(?:[^a-z0-9]|$)/i.test(lower)
  ) {
    return 'SD2.1';
  }

  if (
    lower.includes('1.5') ||
    lower.includes('1-5') ||
    lower.includes('sd15') ||
    lower.includes('sd1.5')
  ) {
    return 'SD1.5';
  }

  if (category === 'upscale_models') return 'Upscaler';
  if (category === 'vae') return 'VAE';
  if (category === 'clip' || category === 'text_encoders') return 'TextEncoder';

  return 'Unknown';
}

/**
 * Classifies a model file using `.safetensors` / `.gguf` header inspection first,
 * falling back to filename/path heuristics and category defaults.
 */
export function inferBaseModel(params: {
  fileName: string;
  relativePath: string;
  category?: ModelCategory;
  filePath?: string;
}): BaseModelFamily {
  const { fileName, relativePath, category, filePath } = params;
  const ext = path.extname(fileName).toLowerCase();

  if (filePath) {
    if (ext === '.safetensors') {
      const header = readSafetensorsHeader(filePath);
      if (header) {
        const fromHeader = classifySafetensorsHeader(header);
        if (fromHeader) return fromHeader;
      }
    } else if (ext === '.gguf') {
      const fromGguf = readGgufArchitecture(filePath);
      if (fromGguf) return fromGguf;
    }
  }

  return inferBaseModelFromPath(fileName, relativePath, category);
}

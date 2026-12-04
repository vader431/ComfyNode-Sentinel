import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  classifySafetensorsHeader,
  inferBaseModel,
  inferBaseModelFromPath,
  readSafetensorsHeader,
} from '@/lib/model-classifier';

function writeTempSafetensors(dir: string, name: string, headerObj: Record<string, unknown>): string {
  const filePath = path.join(dir, name);
  const jsonBuf = Buffer.from(JSON.stringify(headerObj), 'utf-8');
  const lenBuf = Buffer.alloc(8);
  lenBuf.writeBigUInt64LE(BigInt(jsonBuf.length), 0);
  fs.writeFileSync(filePath, Buffer.concat([lenBuf, jsonBuf, Buffer.from([0, 0, 0, 0])]));
  return filePath;
}

describe('model-classifier', () => {
  it('reads and classifies real .safetensors binary headers', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sentinel-cls-'));
    try {
      const sdxlPath = writeTempSafetensors(tmpDir, 'juggernaut_reborn.safetensors', {
        'model.diffusion_model.input_blocks.4.1.transformer_blocks.0.attn2.to_k.weight': {
          dtype: 'F16',
          shape: [640, 2048],
        },
      });
      const sd15Path = writeTempSafetensors(tmpDir, 'dreamshaper_8.safetensors', {
        'model.diffusion_model.input_blocks.1.1.transformer_blocks.0.attn2.to_k.weight': {
          dtype: 'F16',
          shape: [320, 768],
        },
      });
      const sd21Path = writeTempSafetensors(tmpDir, 'v2_model.safetensors', {
        'model.diffusion_model.input_blocks.1.1.transformer_blocks.0.attn2.to_k.weight': {
          dtype: 'F16',
          shape: [320, 1024],
        },
      });
      const fluxPath = writeTempSafetensors(tmpDir, 'custom_weights.safetensors', {
        'double_blocks.0.img_attn.qkv.weight': { dtype: 'BF16', shape: [9216, 3072] },
        'single_blocks.0.linear1.weight': { dtype: 'BF16', shape: [21504, 3072] },
      });
      const qwenPath = writeTempSafetensors(tmpDir, 'image_edit.safetensors', {
        'transformer_blocks.0.img_mod.1.weight': { dtype: 'BF16', shape: [3072, 3072] },
        'transformer_blocks.0.txt_mod.1.weight': { dtype: 'BF16', shape: [3072, 3072] },
      });
      const loraSdxlPath = writeTempSafetensors(tmpDir, 'style_lora.safetensors', {
        'lora_te1_text_model_encoder_layers_0_mlp_fc1.lora_down.weight': { dtype: 'F16', shape: [16, 768] },
        'lora_te2_text_model_encoder_layers_0_mlp_fc1.lora_down.weight': { dtype: 'F16', shape: [16, 1280] },
      });

      expect(readSafetensorsHeader(sdxlPath)).not.toBeNull();
      expect(
        inferBaseModel({
          fileName: 'juggernaut_reborn.safetensors',
          relativePath: 'models/checkpoints/juggernaut_reborn.safetensors',
          category: 'checkpoints',
          filePath: sdxlPath,
        })
      ).toBe('SDXL');
      expect(
        inferBaseModel({
          fileName: 'dreamshaper_8.safetensors',
          relativePath: 'models/checkpoints/dreamshaper_8.safetensors',
          category: 'checkpoints',
          filePath: sd15Path,
        })
      ).toBe('SD1.5');
      expect(
        inferBaseModel({
          fileName: 'v2_model.safetensors',
          relativePath: 'models/checkpoints/v2_model.safetensors',
          category: 'checkpoints',
          filePath: sd21Path,
        })
      ).toBe('SD2.1');
      expect(
        inferBaseModel({
          fileName: 'custom_weights.safetensors',
          relativePath: 'models/unet/custom_weights.safetensors',
          category: 'unet',
          filePath: fluxPath,
        })
      ).toBe('Flux.1');
      expect(
        inferBaseModel({
          fileName: 'image_edit.safetensors',
          relativePath: 'models/diffusion_models/image_edit.safetensors',
          category: 'diffusion_models',
          filePath: qwenPath,
        })
      ).toBe('Qwen');
      expect(
        inferBaseModel({
          fileName: 'style_lora.safetensors',
          relativePath: 'models/loras/style_lora.safetensors',
          category: 'loras',
          filePath: loraSdxlPath,
        })
      ).toBe('SDXL');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('classifies safetensors __metadata__ for SD3 and Wan2.1', () => {
    expect(
      classifySafetensorsHeader({
        __metadata__: { 'modelspec.architecture': 'sd3-medium' },
        'joint_blocks.0.context_block.attn.qkv.weight': { shape: [1536, 1536] },
      })
    ).toBe('SD3');

    expect(
      classifySafetensorsHeader({
        __metadata__: { ss_base_model_version: 'wan2.1_t2v_14b' },
        'blocks.0.cross_attn.q.weight': { shape: [5120, 5120] },
      })
    ).toBe('Wan2.1');
  });

  it('infers architectures from filenames, Qwen 2512/2.1, Wan2.1, and category fallbacks', () => {
    expect(inferBaseModelFromPath('ponyDiffusionV6XL.ckpt', 'models/checkpoints/ponyDiffusionV6XL.ckpt', 'checkpoints')).toBe('SDXL');
    expect(inferBaseModelFromPath('illustrious_v1.pt', 'models/checkpoints/illustrious_v1.pt', 'checkpoints')).toBe('SDXL');
    expect(inferBaseModelFromPath('image_edit_2512_fp8.safetensors', 'models/diffusion_models/image_edit_2512_fp8.safetensors', 'diffusion_models')).toBe('Qwen');
    expect(inferBaseModelFromPath('qwen_2.5_vl_7b.safetensors', 'models/text_encoders/qwen_2.5_vl_7b.safetensors', 'text_encoders')).toBe('Qwen');
    expect(inferBaseModelFromPath('wan2.1_i2v_720p_14B.gguf', 'models/diffusion_models/wan2.1_i2v_720p_14B.gguf', 'diffusion_models')).toBe('Wan2.1');
    expect(inferBaseModelFromPath('4x-UltraSharp.pth', 'models/upscale_models/4x-UltraSharp.pth', 'upscale_models')).toBe('Upscaler');
    expect(inferBaseModelFromPath('ae.safetensors', 'models/vae/ae.safetensors', 'vae')).toBe('VAE');
    expect(inferBaseModelFromPath('t5xxl_fp8_e4m3fn.safetensors', 'models/text_encoders/t5xxl_fp8_e4m3fn.safetensors', 'text_encoders')).toBe('TextEncoder');
  });
});

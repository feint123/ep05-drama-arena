/**
 * Vehicles3D — 统一路由至 Blender 3.1+ 精细雕刻的 16px/m 真 3D 载具模型（汽车 / 外卖电驴 / 自行车）
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { buildBlenderMountOrBeastGroup } from '../models/BlenderMounts3D.20bb999f.js';

export function build3DCarGroup(bodyHex = '#EF4444', roofHex = '#F87171', isTaxi = false) {
  return buildBlenderMountOrBeastGroup(THREE, isTaxi ? 'urban_taxi' : 'urban_sedan', {
    customColors: {
      primary: bodyHex,
      secondary: '#1E293B',
      accent: roofHex,
      trim: isTaxi ? '#FEF08A' : '#E2E8F0',
      isTaxi,
    },
    scale: 1.0,
    initialYaw: 0,
    showPromptRing: false,
  });
}

export function build3DScooterGroup(colorHex = '#FACC15', hasDeliveryBox = true) {
  return buildBlenderMountOrBeastGroup(THREE, 'flash_scooter', {
    customColors: {
      primary: colorHex,
      secondary: '#1E293B',
      accent: '#38BDF8',
      trim: '#F59E0B',
      hasBox: hasDeliveryBox,
    },
    scale: 1.0,
    initialYaw: 0,
    showPromptRing: false,
  });
}

export function build3DBicycleGroup(frameHex = '#38BDF8') {
  return buildBlenderMountOrBeastGroup(THREE, 'urban_bicycle', {
    customColors: {
      primary: frameHex,
      secondary: '#1E293B',
      accent: '#E2E8F0',
      trim: '#CBD5E1',
    },
    scale: 1.0,
    initialYaw: 0,
    showPromptRing: false,
  });
}

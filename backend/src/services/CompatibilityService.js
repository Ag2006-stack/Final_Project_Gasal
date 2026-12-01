import { supabase } from '../config/supabase.js';

function extractSpecs(product) {
  const text = `${product.brand || ''} ${product.name || ''} ${product.description || ''}`.toUpperCase();
  const socketMatch = text.match(/\b(AM4|AM5|LGA\s?1700|LGA\s?1200)\b/);
  const socket = socketMatch ? socketMatch[1].replace(/\s+/, '') : null;

  const ddrMatch = text.match(/\b(DDR4|DDR5)\b/);
  const ddr = ddrMatch ? ddrMatch[1] : null;

  const wattMatch = text.match(/\b(\d{3,4})\s*W\b/);
  const watts = wattMatch ? Number(wattMatch[1]) : null;

  return { socket, ddr, watts };
}

export class CompatibilityService {
  evaluateParts(products) {
    const issues = [];
    const warnings = [];

    const cpus = products.filter((p) => String(p.category).toLowerCase() === 'cpu');
    const mobos = products.filter((p) => String(p.category).toLowerCase() === 'motherboard');
    const rams = products.filter((p) => ['memory', 'ram'].includes(String(p.category).toLowerCase()));
    const psus = products.filter((p) => ['power supply', 'psu'].includes(String(p.category).toLowerCase()));
    const gpus = products.filter((p) => String(p.category).toLowerCase() === 'gpu');

    const cpuSpec = cpus[0] ? extractSpecs(cpus[0]) : null;
    const moboSpec = mobos[0] ? extractSpecs(mobos[0]) : null;
    const ramSpec = rams[0] ? extractSpecs(rams[0]) : null;
    const psuSpec = psus[0] ? extractSpecs(psus[0]) : null;

    if (cpuSpec?.socket && moboSpec?.socket && cpuSpec.socket !== moboSpec.socket) {
      issues.push(
        `Socket mismatch: ${cpus[0].brand} ${cpus[0].name} (${cpuSpec.socket}) is incompatible with ${mobos[0].brand} ${mobos[0].name} (${moboSpec.socket}).`
      );
    }

    if (moboSpec?.ddr && ramSpec?.ddr && moboSpec.ddr !== ramSpec.ddr) {
      issues.push(
        `Memory mismatch: ${mobos[0].brand} ${mobos[0].name} requires ${moboSpec.ddr}, but ${rams[0].brand} ${rams[0].name} is ${ramSpec.ddr}.`
      );
    }

    const estimatedTdp =
      75 +
      cpus.length * 95 +
      gpus.reduce((sum, g) => sum + (/4070|7800|4080|4090/i.test(g.name) ? 240 : 160), 0);
    const recommendedPsuWatts = Math.ceil((estimatedTdp * 1.25) / 50) * 50;

    if (psuSpec?.watts && psuSpec.watts < recommendedPsuWatts) {
      warnings.push(
        `Low PSU headroom: Selected ${psuSpec.watts}W PSU is below the recommended ${recommendedPsuWatts}W for estimated ${estimatedTdp}W load.`
      );
    }

    return {
      compatible: issues.length === 0,
      issues,
      warnings,
      summary: {
        cpuSocket: cpuSpec?.socket || null,
        motherboardSocket: moboSpec?.socket || null,
        ramType: ramSpec?.ddr || moboSpec?.ddr || null,
        estimatedTdpWatts: estimatedTdp,
        recommendedPsuWatts,
        selectedPsuWatts: psuSpec?.watts || null
      }
    };
  }

  async checkProductIds(productIds = []) {
    if (!Array.isArray(productIds) || productIds.length === 0) {
      return this.evaluateParts([]);
    }
    const { data } = await supabase.from('products').select('*').in('id', productIds);
    return this.evaluateParts(data || []);
  }

  async checkUserCart(userId) {
    const { data: rows } = await supabase
      .from('cart_items')
      .select('products(*)')
      .eq('user_id', userId);
    const products = (rows || []).map((r) => r.products).filter(Boolean);
    return this.evaluateParts(products);
  }
}
import { BaseEntity } from './BaseEntity.js';

export class HardwareProduct extends BaseEntity {
  constructor(raw) {
    super(raw.id);
    this.brand = raw.brand || 'Generic';
    this.name = raw.name;
    this.description = raw.description || '';
    this.category = raw.category;
    this.price = Number(raw.price);
    this.stock = Number(raw.stock ?? 0);
    this.imageUrl = raw.image_url ?? raw.imageUrl ?? null;
  }

  validate() {
    return Boolean(this.brand && this.name && this.category && this.price > 0);
  }

  toDTO() {
    return {
      id: this.id,
      brand: this.brand,
      name: this.name,
      description: this.description,
      category: this.category,
      price: this.price,
      stock: this.stock,
      imageUrl: this.imageUrl
    };
  }
}
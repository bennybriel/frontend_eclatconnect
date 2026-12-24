import { describe, expect, it } from 'vitest';
import { clearCategoryFor, rememberCategories, suggestCategory } from '../pages/admin/shopCategory';

const shop = (description: string, category = 'Food & Groceries') => ({ name: 'A shop', description, category }) as any;

describe('clear categories', () => {
  it('keeps bakers and caterers out of food, whatever else they sell', () => {
    expect(clearCategoryFor(shop('I sell cakes, desserts, snacks, food and drinks'))).toBe('Cakes & Pastries');
    expect(clearCategoryFor(shop('I am a caterer for weddings'))).toBe('Catering & Events');
  });
  it('leaves food sellers and unrelated accessories alone', () => {
    expect(clearCategoryFor(shop('I sell rice, meals and cold drinks'))).toBeNull();
    expect(clearCategoryFor(shop("Gas and it's accessories", 'Consulting'))).toBeNull();
  });
  it('suggests a sharper category only once it exists, and never moves tailors to Fashion', () => {
    rememberCategories(['Food & Groceries', 'Fashion & Beauty', 'Tailoring']);
    expect(suggestCategory(shop('I bake cakes'))).toBeNull();
    expect(suggestCategory(shop('Fashion designer, dresses and gowns', 'Tailoring'))).toBeNull();
    rememberCategories(['Food & Groceries', 'Cakes & Pastries']);
    expect(suggestCategory(shop('I bake cakes'))).toBe('Cakes & Pastries');
  });
});

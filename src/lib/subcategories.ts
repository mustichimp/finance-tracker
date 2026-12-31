import type { Category, Subcategory } from '../types/domain';

/** Display-only chips. Tapping one fills the input; nothing is created until Save. */
export const SUBCATEGORY_EXAMPLES: Record<Category, readonly string[]> = {
  expense: ['Groceries', 'Housing', 'Transport', 'Tuition'],
  earning: ['Internships', 'Part-Time Jobs', 'Freelance', 'Scholarships'],
  loan: ['Student Loan', 'Family', 'Friends'],
};

export const canRecord = (subcategories: readonly Subcategory[], category: Category): boolean =>
  subcategories.some((s) => s.category === category);

export function isNameAvailable(
  subcategories: readonly Subcategory[],
  category: Category,
  name: string,
): boolean {
  const wanted = name.trim().toLowerCase();
  return (
    wanted !== '' &&
    !subcategories.some((s) => s.category === category && s.name.trim().toLowerCase() === wanted)
  );
}

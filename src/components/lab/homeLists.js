// Book lists for the homepage rows.
import { books as ALL } from "@/utils/book";

const has = (...keys) => (b) => b.image && keys.some((k) => b.catalogue?.includes(k));
const paid = (b) => b.discountedPrice !== 1;

// Top sellers from GA4 (copies bought, 29 Oct – 25 Nov 2026), in rank order.
export const TOP_SELLERS = [
  "Atomic Habits",
  "The Art of Clarity",
  "Can't Hurt Me",
  "The Psychology of Money (Price Drop)",
  "Haunting Adeline",
  "The Psychology of Money",
  "Thinking, Fast and Slow",
  "The Courage to Be Disliked",
  "Dog Man: A Sprinkle in Time",
  "The Midnight Library",
  "The Silent Patient",
  "The 48 Laws of Power",
  "A Little Life",
  "Zero to One",
  "Japanese Candlestick Charting Techniques",
  "The Art of Spending Money",
  "Mindset: The New Psychology of Success",
  "Never Split the Difference",
  "The Brothers Karamazov",
  "Red Flags and Rishtas",
  "The Inheritance Games",
  "Don't Believe Everything You Think",
]
  .map((n) => ALL.find((b) => b.name === n && b.image))
  .filter(Boolean);
export const ONE_RUPEE = ALL.filter((b) => b.discountedPrice === 1 && b.image);
export const TRENDING = ALL.filter((b) => has("trending")(b) && paid(b));
export const FICTION = ALL.filter((b) => has("fiction")(b) && paid(b));
export const BESTSELLERS = ALL.filter((b) => has("bestseller")(b) && paid(b));
export const NEW_ARRIVALS = ALL.slice(-50).reverse().filter((b) => b.image && paid(b)).slice(0, 24);
export const CHILDREN = ALL.filter(has("children", "kids", "graphic-novel"));

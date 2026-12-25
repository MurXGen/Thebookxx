// Reader photos: the same files as the live homepage gallery (ReviewGallery).
// That gallery's names and quotes are placeholders, so they are not used here.
const P = "/review/bookreviews/";
const PHOTOS = [
  { img: `${P}thebookx-reader-order-ikigai-midnight-library-alchemist-monk-who-sold-his-ferrari.jpg`, wide: true, alt: "Six books from one TheBookX order, with a free bookmark: Ikigai, Myth = Mithya, The Midnight Library, Red Flags and Rishtas, The Monk Who Sold His Ferrari and The Alchemist" },
  { img: `${P}review-3.jpeg`, alt: "A reader holding Don't Believe Everything You Think with two more books" },
  { img: `${P}review-7.jpeg`, alt: "A reader's copy of Never Lie by Freida McFadden" },
  { img: `${P}thebookx-reader-order-psychology-of-money-mindset-manifest-art-of-reading-minds.jpg`, wide: true, alt: "A reader's order: The Psychology of Money, Mindset, Manifest and The Art of Reading Minds" },
  { img: `${P}review-4.jpeg`, alt: "A reader's copy of The Kite Runner by Khaled Hosseini" },
  { img: `${P}review-1.jpeg`, alt: "A reader's order with The Alchemist and The Subtle Art of Not Giving a F*ck" },
  { img: `${P}review-2.jpeg`, alt: "A reader's copy of Bulls, Bears and Other Beasts by Santosh Nair" },
  { img: `${P}review-5.jpeg`, alt: "A large TheBookX order laid out, with Mindset, Atomic Habits and Ikigai" },
  { img: `${P}review-6.jpeg`, alt: "A reader's copy of The Boy, the Mole, the Fox and the Horse" },
];

// Real reviews sent through /review, word for word. Picked by hand, because the
// form's entries can contain personal details.
const QUOTES = [
  { text: "The books are in superb quality and the packaging is also good.", stars: 5 },
  { text: "The book is so amazing. I loved it!!! LOVE YOU FREIDA!!", stars: 5, book: "The Housemaid" },
  { text: "It was awesome I found books at a very cheap price, even though it took time to deliver but it was worth it!", stars: 5 },
  { text: "Loved it ! The plot was so good. What a twist at the end!!", stars: 4, book: "The Housemaid Is Watching" },
  { text: "Best place to buy affordable books online. With affordable price thank you.", stars: 5 },
  { text: "amazing and mind blowing", stars: 5, book: "Dark Matter" },
  { text: "Thank you for delivered book with safe packing", stars: 5 },
  { text: "The platform is user friendly and the overall service is good.", stars: 4 },
  { text: "Nice books with premium quality", stars: 5 },
];

// Photo, quote, photo, quote…
export const LAB_REVIEWS = PHOTOS.flatMap((p, i) => (QUOTES[i] ? [p, QUOTES[i]] : [p]));

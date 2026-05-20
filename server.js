const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/bookhub';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// MongoDB connection
mongoose
  .connect(MONGODB_URI)
  .then(() => console.log('MongoDB connected successfully'))
  .catch((error) => {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  });

// Schemas and Models
const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    author: { type: String, required: true, trim: true },
    genre: { type: String, required: true, trim: true }
  },
  { timestamps: true }
);

// Prevent duplicate book title + author
bookSchema.index({ title: 1, author: 1 }, { unique: true });

const reviewSchema = new mongoose.Schema(
  {
    bookId: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    reviewer: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true }
  },
  { timestamps: true }
);

const Book = mongoose.model('Book', bookSchema);
const Review = mongoose.model('Review', reviewSchema);

const formatBook = (book) => ({
  id: book._id.toString(),
  title: book.title,
  author: book.author,
  genre: book.genre
});

const formatReview = (review) => ({
  id: review._id.toString(),
  bookId: review.bookId && review.bookId._id ? review.bookId._id.toString() : review.bookId.toString(),
  reviewer: review.reviewer,
  rating: review.rating,
  comment: review.comment
});

// HTML routes
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/add-book', (req, res) => res.sendFile(path.join(__dirname, 'public', 'add-book.html')));
app.get('/reviews', (req, res) => res.sendFile(path.join(__dirname, 'public', 'reviews.html')));

// API routes
app.get('/api/books', async (req, res) => {
  try {
    const books = await Book.find().sort({ createdAt: -1 });
    res.json(books.map(formatBook));
  } catch (error) {
    res.status(500).json({ error: 'Failed to load books.' });
  }
});

app.post('/api/books', async (req, res) => {
  try {
    const { title, author, genre } = req.body;
    if (!title || !author || !genre) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    const existingBook = await Book.findOne({
      title: new RegExp(`^${title.trim()}$`, 'i'),
      author: new RegExp(`^${author.trim()}$`, 'i')
    });

    if (existingBook) {
      return res.status(400).json({ error: 'This book already exists!' });
    }

    const newBook = await Book.create({ title, author, genre });
    res.status(201).json(formatBook(newBook));
  } catch (error) {
    res.status(500).json({ error: 'Failed to save book.' });
  }
});

app.get('/api/reviews', async (req, res) => {
  try {
    const reviews = await Review.find().sort({ createdAt: -1 });
    res.json(reviews.map(formatReview));
  } catch (error) {
    res.status(500).json({ error: 'Failed to load reviews.' });
  }
});

app.post('/api/reviews', async (req, res) => {
  try {
    const { bookId, reviewer, rating, comment } = req.body;
    if (!bookId || !reviewer || !rating || !comment) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    if (!mongoose.Types.ObjectId.isValid(bookId)) {
      return res.status(400).json({ error: 'Invalid book selected.' });
    }

    const bookExists = await Book.exists({ _id: bookId });
    if (!bookExists) {
      return res.status(404).json({ error: 'Book not found.' });
    }

    const newReview = await Review.create({
      bookId,
      reviewer,
      rating: Number(rating),
      comment
    });

    res.status(201).json(formatReview(newReview));
  } catch (error) {
    res.status(500).json({ error: 'Failed to save review.' });
  }
});
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));

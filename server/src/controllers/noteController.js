const Note = require('../models/Note');
const { AppError, asyncWrapper } = require('../middleware/errorHandler');
const { awardXP } = require('../services/gamificationService');
const pick = (obj, fields) => Object.fromEntries(fields.filter((f) => obj[f] !== undefined).map((f) => [f, obj[f]]));


const getNotes = asyncWrapper(async (req, res) => {
  const { subject, search, tag } = req.query;
  const query = { userId: req.user._id };
  if (subject) query.subject = subject;
  if (tag) query.tags = tag;
  if (search) query.$text = { $search: search };
  const notes = await Note.find(query).sort({ isPinned: -1, updatedAt: -1 }).lean();

  res.json({ success: true, data: notes });
});

const createNote = asyncWrapper(async (req, res) => {
  const note = await Note.create({ ...pick(req.body, ['title','content','subject','topic','tags','color','isPinned']), userId: req.user._id });
  await awardXP(req.user._id, 'noteAdded');
  res.status(201).json({ success: true, data: note });
});

const updateNote = asyncWrapper(async (req, res) => {
  const note = await Note.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    pick(req.body, ['title','content','subject','topic','tags','color','isPinned']),
    { new: true, runValidators: true }
  );
  if (!note) throw new AppError('Note not found', 404);
  res.json({ success: true, data: note });
});

const deleteNote = asyncWrapper(async (req, res) => {
  const note = await Note.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!note) throw new AppError('Note not found', 404);
  res.json({ success: true, message: 'Note deleted' });
});

module.exports = { getNotes, createNote, updateNote, deleteNote };

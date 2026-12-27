import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// One recipient per award (ids only: names, logos and photos always come from the live Team /
// Player records, so nothing is duplicated). Keys match packages/shared/src/awards.js.
const selectionSchema = new mongoose.Schema({
  winner: { type: ObjectId, ref: 'Team', default: null },
  runnerUp: { type: ObjectId, ref: 'Team', default: null },
  manOfTheSeries: { type: ObjectId, ref: 'Player', default: null },
  bestBatsman: { type: ObjectId, ref: 'Player', default: null },
  bestBowler: { type: ObjectId, ref: 'Player', default: null },
  risingStar: { type: ObjectId, ref: 'Player', default: null },
}, { _id: false });

const actorSchema = new mongoose.Schema({ id: String, username: String }, { _id: false });

// The awards of ONE category (Men's / Ladies / Kids of one season). Additive collection.
//
// `draft` is what the administrator is working on; `published` is the snapshot the public sees.
// They are separate so a correction can be prepared without changing the showcase until it is
// published again — and so a draft can never reach a public endpoint.
const categoryAwardsSchema = new mongoose.Schema({
  tournament: { type: ObjectId, ref: 'Tournament' },
  category: { type: ObjectId, ref: 'Category', required: true, unique: true },
  draft: { type: selectionSchema, default: () => ({}) },
  published: { type: selectionSchema, default: null },
  // Publication status: 'published' while a snapshot is public.
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  // Selection status of the draft: 'complete' when every award of the category has a recipient.
  selectionStatus: { type: String, enum: ['incomplete', 'complete'], default: 'incomplete' },
  createdBy: actorSchema,
  updatedBy: actorSchema,
  publishedBy: actorSchema,
  publishedAt: Date,
  unpublishedBy: actorSchema,
  unpublishedAt: Date,
}, { timestamps: true });

export const CategoryAwards = mongoose.model('CategoryAwards', categoryAwardsSchema);

const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  name: { type: String, trim: true, required: true, maxlength: 60 },
  email: { type: String, trim: true, lowercase: true, unique: true, required: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['student', 'professor'], default: 'student' },
  readAt: { type: Number, default: 0 },
  sessionVersion: { type: Number, default: 0 }
}, { timestamps: true })

module.exports = mongoose.model('User', userSchema)

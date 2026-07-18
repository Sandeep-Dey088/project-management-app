import mongoose from 'mongoose';

const commentReactionSchema = new mongoose.Schema(
  {
    emoji: {
      type: String,
      required: true,
    },
    users: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: [true, 'Comment content cannot be empty'],
      trim: true,
    },
    attachments: [
      {
        name: String,
        url: String,
      },
    ],
    reactions: [commentReactionSchema],
  },
  {
    timestamps: true,
  }
);

commentSchema.index({ task: 1 });

const Comment = mongoose.model('Comment', commentSchema);
export default Comment;

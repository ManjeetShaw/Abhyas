// const fs = require("fs");
// const Resume = require("../models/Resume");
// const { parseResumeFile } = require("../services/resumeParser");
// const { scoreResumeAts } = require("../services/aiService");

// // @route POST /api/resume/upload
// const uploadResume = async (req, res) => {
//   try {
//     if (!req.file) {
//       return res.status(400).json({ message: "No file uploaded" });
//     }

//     const parsed = await parseResumeFile(req.file.path);

//     // Replace any existing resume for this user (delete old file first)
//     const existing = await Resume.findOne({ userId: req.user.id });
//     if (existing && fs.existsSync(existing.filePath)) {
//       fs.unlinkSync(existing.filePath);
//     }

//     const resume = await Resume.findOneAndUpdate(
//       { userId: req.user.id },
//       {
//         userId: req.user.id,
//         fileName: req.file.originalname,
//         filePath: req.file.path,
//         extractedText: parsed.extractedText,
//         skills: parsed.skills,
//         experience: parsed.experience,
//         education: parsed.education,
//         projects: parsed.projects,
//       },
//       { upsert: true, new: true, setDefaultsOnInsert: true }
//     );

//     res.status(201).json({
//       message: "Resume uploaded and parsed successfully",
//       resume: {
//         id: resume._id,
//         fileName: resume.fileName,
//         skills: resume.skills,
//         experience: resume.experience,
//         education: resume.education,
//         projects: resume.projects,
//         uploadedAt: resume.createdAt,
//       },
//     });
//   } catch (err) {
//     res.status(500).json({ message: "Resume upload failed", error: err.message });
//   }
// };

// // @route GET /api/resume
// const getResume = async (req, res) => {
//   try {
//     const resume = await Resume.findOne({ userId: req.user.id });
//     if (!resume) {
//       return res.status(404).json({ message: "No resume uploaded yet" });
//     }
//     res.status(200).json({ resume });
//   } catch (err) {
//     res.status(500).json({ message: "Could not fetch resume", error: err.message });
//   }
// };

// // @route DELETE /api/resume
// const deleteResume = async (req, res) => {
//   try {
//     const resume = await Resume.findOne({ userId: req.user.id });
//     if (!resume) {
//       return res.status(404).json({ message: "No resume to delete" });
//     }
//     if (fs.existsSync(resume.filePath)) {
//       fs.unlinkSync(resume.filePath);
//     }
//     await resume.deleteOne();
//     res.status(200).json({ message: "Resume deleted" });
//   } catch (err) {
//     res.status(500).json({ message: "Could not delete resume", error: err.message });
//   }
// };

// // @route POST /api/resume/ats-score
// // Scores the candidate's uploaded resume against a pasted job description
// // using AI, and persists the result on the Resume document.
// const getAtsScore = async (req, res) => {
//   try {
//     const { jobDescription } = req.body;
//     if (!jobDescription || !jobDescription.trim()) {
//       return res.status(400).json({ message: "Job description is required" });
//     }

//     const resume = await Resume.findOne({ userId: req.user.id });
//     if (!resume) {
//       return res.status(404).json({ message: "Upload a resume first" });
//     }

//     const result = await scoreResumeAts({
//       resumeText: resume.extractedText,
//       jobDescription,
//     });

//     resume.lastAtsCheck = {
//       atsScore: result.atsScore,
//       missingKeywords: result.missingKeywords || [],
//       suggestions: result.suggestions || [],
//       jobDescription,
//       checkedAt: new Date(),
//     };
//     await resume.save();

//     res.status(200).json({ atsCheck: resume.lastAtsCheck });
//   } catch (err) {
//     res.status(500).json({ message: "Could not compute ATS score", error: err.message });
//   }
// };

// module.exports = { uploadResume, getResume, deleteResume, getAtsScore };




const fs = require("fs");
const Resume = require("../models/Resume");
const { parseResumeFile } = require("../services/resumeParser");
const { scoreResumeAts } = require("../services/aiService");

// @route POST /api/resume/upload
const uploadResume = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const parsed = await parseResumeFile(req.file.path);

    // Check whether this user already has any resumes
    const resumeCount = await Resume.countDocuments({
      userId: req.user.id,
    });

    // The first uploaded resume automatically becomes primary
    const isPrimary = resumeCount === 0;

    const resume = await Resume.create({
      userId: req.user.id,
      fileName: req.file.originalname,
      filePath: req.file.path,
      extractedText: parsed.extractedText,
      skills: parsed.skills,
      experience: parsed.experience,
      education: parsed.education,
      projects: parsed.projects,
      isPrimary,
    });

    res.status(201).json({
      message: "Resume uploaded and parsed successfully",
      resume: {
        id: resume._id,
        fileName: resume.fileName,
        skills: resume.skills,
        experience: resume.experience,
        education: resume.education,
        projects: resume.projects,
        isPrimary: resume.isPrimary,
        uploadedAt: resume.createdAt,
      },
    });
  } catch (err) {
    // Remove uploaded file if database/parsing fails
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (fileErr) {
        console.error("Could not remove failed upload:", fileErr.message);
      }
    }

    res.status(500).json({
      message: "Resume upload failed",
      error: err.message,
    });
  }
};

// @route GET /api/resume
// Returns all resumes belonging to the logged-in user
const getResume = async (req, res) => {
  try {
    const resumes = await Resume.find({
      userId: req.user.id,
    }).sort({
      isPrimary: -1,
      createdAt: -1,
    });

    if (!resumes.length) {
      return res.status(404).json({
        message: "No resume uploaded yet",
      });
    }

    res.status(200).json({
      resumes,
    });
  } catch (err) {
    res.status(500).json({
      message: "Could not fetch resumes",
      error: err.message,
    });
  }
};

// @route PATCH /api/resume/:id/primary
// Makes the selected resume the user's primary resume
const setPrimaryResume = async (req, res) => {
  try {
    const { id } = req.params;

    const resume = await Resume.findOne({
      _id: id,
      userId: req.user.id,
    });

    if (!resume) {
      return res.status(404).json({
        message: "Resume not found",
      });
    }

    // Remove primary status from all other resumes
    await Resume.updateMany(
      {
        userId: req.user.id,
        _id: { $ne: resume._id },
      },
      {
        $set: { isPrimary: false },
      }
    );

    // Make selected resume primary
    resume.isPrimary = true;
    await resume.save();

    res.status(200).json({
      message: "Primary resume updated successfully",
      resume,
    });
  } catch (err) {
    res.status(500).json({
      message: "Could not update primary resume",
      error: err.message,
    });
  }
};

// @route DELETE /api/resume/:id
// Deletes one specific resume
const deleteResume = async (req, res) => {
  try {
    const { id } = req.params;

    const resume = await Resume.findOne({
      _id: id,
      userId: req.user.id,
    });

    if (!resume) {
      return res.status(404).json({
        message: "Resume not found",
      });
    }

    // Delete physical file
    if (resume.filePath && fs.existsSync(resume.filePath)) {
      fs.unlinkSync(resume.filePath);
    }

    const wasPrimary = resume.isPrimary;

    await resume.deleteOne();

    // If the deleted resume was primary,
    // promote the newest remaining resume.
    if (wasPrimary) {
      const nextResume = await Resume.findOne({
        userId: req.user.id,
      }).sort({
        createdAt: -1,
      });

      if (nextResume) {
        nextResume.isPrimary = true;
        await nextResume.save();
      }
    }

    res.status(200).json({
      message: "Resume deleted successfully",
    });
  } catch (err) {
    res.status(500).json({
      message: "Could not delete resume",
      error: err.message,
    });
  }
};

// @route POST /api/resume/ats-score
// Scores the user's primary resume against a pasted job description.
const getAtsScore = async (req, res) => {
  try {
    const { jobDescription } = req.body;

    if (!jobDescription || !jobDescription.trim()) {
      return res.status(400).json({
        message: "Job description is required",
      });
    }

    // ATS always uses the primary resume
    const resume = await Resume.findOne({
      userId: req.user.id,
      isPrimary: true,
    });

    if (!resume) {
      return res.status(404).json({
        message: "Set a primary resume first",
      });
    }

    const result = await scoreResumeAts({
      resumeText: resume.extractedText,
      jobDescription,
    });

    resume.lastAtsCheck = {
      atsScore: result.atsScore,
      missingKeywords: result.missingKeywords || [],
      suggestions: result.suggestions || [],
      jobDescription,
      checkedAt: new Date(),
    };

    await resume.save();

    res.status(200).json({
      atsCheck: resume.lastAtsCheck,
      resumeId: resume._id,
      resumeName: resume.fileName,
    });
  } catch (err) {
    res.status(500).json({
      message: "Could not compute ATS score",
      error: err.message,
    });
  }
};

module.exports = {
  uploadResume,
  getResume,
  deleteResume,
  setPrimaryResume,
  getAtsScore,
};
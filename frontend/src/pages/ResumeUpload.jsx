// import { useEffect, useState } from "react";
// import { Link } from "react-router-dom";
// import api from "../services/api";

// export default function ResumeUpload() {
//   const [resume, setResume] = useState(null);
//   const [file, setFile] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [uploading, setUploading] = useState(false);
//   const [error, setError] = useState("");

//   const fetchResume = async () => {
//     try {
//       const { data } = await api.get("/resume");
//       setResume(data.resume);
//     } catch {
//       setResume(null);
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchResume();
//   }, []);

//   const handleUpload = async (e) => {
//     e.preventDefault();
//     if (!file) return;
//     setError("");
//     setUploading(true);

//     const formData = new FormData();
//     formData.append("resume", file);

//     try {
//       const { data } = await api.post("/resume/upload", formData, {
//         headers: { "Content-Type": "multipart/form-data" },
//       });
//       setResume(data.resume);
//       setFile(null);
//     } catch (err) {
//       setError(err.response?.data?.message || "Upload failed");
//     } finally {
//       setUploading(false);
//     }
//   };

//   const handleDelete = async () => {
//     try {
//       await api.delete("/resume");
//       setResume(null);
//     } catch (err) {
//       setError(err.response?.data?.message || "Could not delete resume");
//     }
//   };

//   if (loading) return <div className="center-screen">Loading...</div>;

//   return (
//     <div className="page-container">
//       <header className="page-header">
//         <h1>Resume</h1>
//         <Link to="/dashboard" className="link-muted">
//           ← Back to Dashboard
//         </Link>
//       </header>

//       <div className="panel">
//         {error && <div className="error-banner">{error}</div>}

//         {!resume ? (
//           <form onSubmit={handleUpload} className="resume-form">
//             <p className="muted">Upload a PDF resume to get started (max 5MB).</p>
//             <input
//               type="file"
//               accept="application/pdf"
//               onChange={(e) => setFile(e.target.files[0])}
//             />
//             <button type="submit" className="primary-btn" disabled={!file || uploading}>
//               {uploading ? "Uploading & parsing..." : "Upload Resume"}
//             </button>
//           </form>
//         ) : (
//           <div className="resume-summary">
//             <p>
//               <strong>{resume.fileName}</strong> uploaded{" "}
//               {new Date(resume.uploadedAt || resume.createdAt).toLocaleDateString()}
//             </p>

//             <Link to="/ats-score" className="ghost-btn as-link" style={{ marginBottom: 16, display: "inline-block" }}>
//               📊 Check ATS Score Against a Job
//             </Link>

//             <h3>Detected Skills</h3>
//             {resume.skills?.length ? (
//               <div className="skill-chips">
//                 {resume.skills.map((skill) => (
//                   <span className="chip" key={skill}>
//                     {skill}
//                   </span>
//                 ))}
//               </div>
//             ) : (
//               <p className="muted">No skills detected — try a more detailed resume.</p>
//             )}

//             {resume.projects?.length > 0 && (
//               <>
//                 <h3>Projects</h3>
//                 <ul>
//                   {resume.projects.slice(0, 5).map((p, i) => (
//                     <li key={i}>{p}</li>
//                   ))}
//                 </ul>
//               </>
//             )}

//             {resume.experience?.length > 0 && (
//               <>
//                 <h3>Experience</h3>
//                 <ul>
//                   {resume.experience.slice(0, 5).map((e, i) => (
//                     <li key={i}>{e}</li>
//                   ))}
//                 </ul>
//               </>
//             )}

//             <button className="danger" onClick={handleDelete}>
//               Remove Resume
//             </button>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// }

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

export default function ResumeUpload() {
  const [resumes, setResumes] = useState([]);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const fetchResumes = async () => {
    try {
      const { data } = await api.get("/resume");
      setResumes(data.resumes || []);
    } catch (err) {
      setError(err.response?.data?.message || "Could not fetch resumes");
      setResumes([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResumes();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();

    if (!file) {
      setError("Please select a resume first");
      return;
    }

    setError("");
    setUploading(true);

    const formData = new FormData();
    formData.append("resume", file);

    try {
      await api.post("/resume/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setFile(null);

      // Refresh the complete resume list
      await fetchResumes();
    } catch (err) {
      setError(err.response?.data?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = async (resumeId) => {
    try {
      setError("");

      await api.patch(`/resume/${resumeId}/primary`);

      await fetchResumes();
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not set primary resume"
      );
    }
  };

  const handleDelete = async (resumeId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this resume?"
    );

    if (!confirmed) return;

    try {
      setError("");

      await api.delete(`/resume/${resumeId}`);

      await fetchResumes();
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not delete resume"
      );
    }
  };

  if (loading) {
    return <div className="center-screen">Loading...</div>;
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Resume</h1>
          <p className="text-muted">
            Upload and manage your resumes
          </p>
        </div>

        <Link to="/dashboard" className="link-muted">
          ← Dashboard
        </Link>
      </header>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {/* Upload Section */}
      <section className="card">
        <h2>Upload Resume</h2>

        <form onSubmit={handleUpload}>
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />

          {file && (
            <p className="text-muted">
              Selected: {file.name}
            </p>
          )}

          <button
            type="submit"
            disabled={uploading || !file}
          >
            {uploading ? "Uploading..." : "Upload Resume"}
          </button>
        </form>
      </section>

      {/* Resume List */}
      <section className="card">
        <div className="section-header">
          <h2>Your Resumes</h2>
          <span className="text-muted">
            {resumes.length} resume{resumes.length !== 1 ? "s" : ""}
          </span>
        </div>

        {resumes.length === 0 ? (
          <p className="text-muted">
            You haven't uploaded any resumes yet.
          </p>
        ) : (
          <div className="resume-list">
            {resumes.map((resume) => (
              <div
                key={resume._id || resume.id}
                className="resume-item"
              >
                <div className="resume-info">
                  <h3>{resume.fileName}</h3>

                  {resume.isPrimary && (
                    <span className="primary-badge">
                      ★ Primary
                    </span>
                  )}

                  <p className="text-muted">
                    Uploaded{" "}
                    {resume.createdAt
                      ? new Date(resume.createdAt).toLocaleDateString()
                      : "recently"}
                  </p>
                </div>

                <div className="resume-actions">
                  {!resume.isPrimary && (
                    <button
                      type="button"
                      onClick={() =>
                        handleSetPrimary(resume._id || resume.id)
                      }
                    >
                      Make Primary
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      handleDelete(resume._id || resume.id)
                    }
                    disabled={resume.isPrimary && resumes.length === 1}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}




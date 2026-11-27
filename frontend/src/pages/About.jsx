import React from 'react';
import './About.css';

export default function About() {
  return (
    <div className="about page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">🏥 About City General Hospital</div>
          <div className="page-header-subtitle">Serving the community with compassionate care</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          <div className="about__grid">
            <div className="about__card">
              <h3>🏛️ Our History</h3>
              <p>City General Hospital has served the community for over 35 years, growing from a small 20-bed facility into a modern multi-specialty hospital with 3 floors, 50+ rooms, and state-of-the-art medical technology.</p>
            </div>

            <div className="about__card">
              <h3>🎯 Our Mission</h3>
              <p>To provide accessible, high-quality healthcare to every patient through advanced medical services, skilled professionals, and now — smart campus navigation that reduces stress and saves time.</p>
            </div>

            <div className="about__card">
              <h3>👁️ Our Vision</h3>
              <p>To be the region's most trusted healthcare destination, where technology and compassion work together. The Campus Navigator is part of our digital-first patient experience initiative.</p>
            </div>
          </div>

          <div className="about__project card">
            <h3>🧭 About This Project</h3>
            <p>
              The <strong>Hospital Campus Navigator</strong> is a smart navigation system built to help patients and visitors find their way across the hospital campus. It uses the <strong>A* shortest-path algorithm</strong> to calculate optimal routes between any two locations.
            </p>
            <div className="about__tech">
              <h4>Technology Stack</h4>
              <div className="about__tech-badges">
                <span className="badge badge-blue">React.js</span>
                <span className="badge badge-blue">Vite</span>
                <span className="badge badge-blue">Node.js</span>
                <span className="badge badge-blue">Express.js</span>
                <span className="badge badge-blue">MongoDB</span>
                <span className="badge badge-blue">Mongoose</span>
                <span className="badge badge-blue">A* Algorithm</span>
                <span className="badge badge-blue">SVG Maps</span>
                <span className="badge badge-blue">Web Speech API</span>
                <span className="badge badge-blue">QR Codes</span>
              </div>
            </div>
            <div className="alert alert-warning" style={{ marginTop: 16 }}>
              ⚠️ <strong>Note:</strong> This is a demonstration system for academic purposes. All hospital data is sample demonstration data.
            </div>
          </div>

          <div className="about__team">
            <h3>👨‍⚕️ Our Departments</h3>
            <div className="about__depts">
              {[
                { name: 'Emergency Medicine', floor: 1, icon: '🚨' },
                { name: 'Cardiology', floor: 2, icon: '❤️' },
                { name: 'Neurology', floor: 2, icon: '🧠' },
                { name: 'Surgery', floor: 3, icon: '🔪' },
                { name: 'Orthopedics', floor: 3, icon: '🦴' },
                { name: 'General Medicine', floor: 2, icon: '🩺' },
              ].map(d => (
                <div key={d.name} className="about__dept">
                  <span className="about__dept-icon">{d.icon}</span>
                  <div>
                    <strong>{d.name}</strong>
                    <small>Floor {d.floor}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

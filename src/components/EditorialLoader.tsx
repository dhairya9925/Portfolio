import React from "react";
import "@/styles/EditorialLoader.css";

export const EditorialLoader: React.FC = () => {
  const totalDots = 7 * 6;

  return (
    <div className="editorial-loader-container">
      <div className="editorial-loader-content">
        <div className="editorial-loader-grid">
          {Array.from({ length: totalDots }).map((_, i) => (
            <div
              key={i}
              className="editorial-loader-dot"
              style={{ animationDelay: `${i * 0.05}s` }}
            />
          ))}
        </div>
        <div className="editorial-loader-text">Loading</div>
      </div>
    </div>
  );
};

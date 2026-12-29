import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import Timestamps from "./pages/TimeStamps";
import Keywords from "./pages/Keywords";
import Comments from "./pages/Comments";

const App = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/timestamps" element={<Timestamps />} />
        <Route path="/keywords" element={<Keywords />} />
        <Route path="/comments" element={<Comments />} />
      </Routes>
    </Router>
  );
};

export default App;

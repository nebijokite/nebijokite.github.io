import { useState } from "react";
import Hero from "../components/Hero";
import Works from "../components/Works";
import AboutSlider from "../components/AboutSlider";
import Footer from "../components/Footer";
import ProjectModal from "../components/ProjectModal";

export default function Home() {
  const [activeProject, setActiveProject] = useState(null);

  return (
    <>
      <main>
        <Hero />
        <Works onOpenProject={setActiveProject} />
        <AboutSlider />
      </main>
      <Footer />

      <ProjectModal project={activeProject} onClose={() => setActiveProject(null)} />
    </>
  );
}

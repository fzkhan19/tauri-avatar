import { AvatarPanel } from "@/components/dashboard/avatar-panel";
import "./App.css";

function App() {
  return (
    <main className="w-full min-h-screen relative bg-[#09090b] text-white flex flex-col items-center font-sans tracking-tight">

      {/* Extremely Minimal Grid Background */}
      <div className="absolute inset-0 z-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:24px_24px]"></div>

      <div className="z-10 w-full h-screen overflow-hidden">
             <AvatarPanel />
      </div>
    </main>
  );
}

export default App;

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import AuroraBackground from "./components/AuroraBackground";
import CommandPalette from "./components/CommandPalette";
import LibraryView from "./components/LibraryView";
import ModelsView from "./components/ModelsView";
import PlayerBar from "./components/PlayerBar";
import SettingsView from "./components/SettingsView";
import Sidebar from "./components/Sidebar";
import StudioView from "./components/StudioView";
import Toasts from "./components/Toasts";
import { useApp, type ViewName } from "./store/useApp";
import { usePlayer } from "./store/usePlayer";

const views: Record<ViewName, React.ComponentType> = {
  studio: StudioView,
  library: LibraryView,
  models: ModelsView,
  settings: SettingsView,
};

export default function App() {
  const view = useApp((s) => s.view);
  const {
    connectEvents,
    refreshTracks,
    refreshPresets,
    refreshSystem,
    refreshModels,
  } = useApp();
  const initPlayer = usePlayer((s) => s.init);

  useEffect(() => {
    initPlayer();
    connectEvents();
    refreshTracks();
    refreshPresets();
    refreshSystem();
    refreshModels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const View = views[view] ?? StudioView;

  return (
    <div className="relative flex h-full flex-col">
      <AuroraBackground />
      <div className="relative z-10 flex min-h-0 flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="h-full"
            >
              <View />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <PlayerBar />
      <CommandPalette />
      <Toasts />
    </div>
  );
}

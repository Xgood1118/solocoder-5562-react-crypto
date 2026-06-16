import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { useState, useEffect } from "react";
import Dashboard from "@/pages/Dashboard";
import Encrypt from "@/pages/Encrypt";
import RSAKeys from "@/pages/RSAKeys";
import Sign from "@/pages/Sign";
import Hash from "@/pages/Hash";
import Hybrid from "@/pages/Hybrid";
import Password from "@/pages/Password";
import Certificate from "@/pages/Certificate";
import KeyStore from "@/pages/KeyStore";
import Audit from "@/pages/Audit";
import LockScreen from "@/components/LockScreen";
import Layout from "@/components/Layout";
import { useAppStore } from "@/store";
import { useAutoLock } from "@/hooks/useAutoLock";
import { initSodium } from "@/crypto/sodium";
import { initDB } from "@/db";

function formatLockDisplay(isLocked: boolean, timeUntilLock: number): string {
  if (isLocked) return "Locked";
  const min = Math.floor(timeUntilLock / 60000);
  const sec = Math.floor((timeUntilLock % 60000) / 1000);
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

export default function App() {
  const { isLocked, isInitialized, setInitialized, checkMasterPasswordExists } = useAppStore();
  const { timeUntilLock } = useAutoLock();
  const [initError, setInitError] = useState("");

  useEffect(() => {
    if (!isInitialized) {
      Promise.all([initSodium(), initDB()])
        .then(async () => {
          setInitialized(true);
          await checkMasterPasswordExists();
        })
        .catch((err) => setInitError(err.message));
    }
  }, [isInitialized, setInitialized, checkMasterPasswordExists]);

  const handleUnlock = async (password: string): Promise<boolean> => {
    const { unlock, setupMasterPassword, isFirstTime } = useAppStore.getState();
    
    if (isFirstTime) {
      await setupMasterPassword(password);
      return true;
    }
    
    return unlock(password);
  };

  const lockDisplay = formatLockDisplay(isLocked, timeUntilLock);

  if (initError) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0a0e17] text-red-400 p-8">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-bold mb-2">Initialization Error</h1>
          <p className="text-sm">{initError}</p>
        </div>
      </div>
    );
  }

  if (!isInitialized) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0a0e17]">
        <div className="text-neon font-mono text-lg animate-pulse">
          Initializing CryptoVault...
        </div>
      </div>
    );
  }

  if (isLocked) {
    return <LockScreen onUnlock={handleUnlock} />;
  }

  return (
    <Router>
      <Layout lockCountdown={lockDisplay} isLocked={isLocked}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/encrypt" element={<Encrypt />} />
          <Route path="/rsa" element={<RSAKeys />} />
          <Route path="/sign" element={<Sign />} />
          <Route path="/hash" element={<Hash />} />
          <Route path="/hybrid" element={<Hybrid />} />
          <Route path="/password" element={<Password />} />
          <Route path="/certificate" element={<Certificate />} />
          <Route path="/keystore" element={<KeyStore />} />
          <Route path="/audit" element={<Audit />} />
        </Routes>
      </Layout>
    </Router>
  );
}

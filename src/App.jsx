import { useState } from "react";
import Papa from "papaparse";
import toast, { Toaster } from "react-hot-toast";
import { supabase } from "./lib/supabaseClient";
import Dashboard from "./components/Dashboard";

function App() {
  const [urls, setUrls] = useState([]);
  const [mode, setMode] = useState("playwright");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Reset the input value so the same file can be selected again
    e.target.value = "";

    Papa.parse(file, {
      complete: (results) => {
        const rows = results.data;
        if (rows.length === 0) return;

        // Smart Column Detection (First 3 columns)
        let targetColIndex = -1;

        // Check first 10 rows to find a URL
        for (let i = 0; i < Math.min(rows.length, 10); i++) {
          const row = rows[i];
          for (let j = 0; j < Math.min(row.length, 3); j++) {
            if (row[j] && row[j].includes("http")) {
              targetColIndex = j;
              break;
            }
          }
          if (targetColIndex !== -1) break;
        }

        if (targetColIndex === -1) {
          toast.error("No URL column found in the first 3 columns!");
          return;
        }

        // Extract URLs
        const extractedUrls = rows
          .map((row) => row[targetColIndex])
          .filter((url) => url && url.includes("http")); // Basic validation

        setUrls(extractedUrls);
        toast.success(`Loaded ${extractedUrls.length} URLs`);
      },
      header: false, // Assume raw CSV for now
    });
  };

  const startProcessing = async () => {
    if (urls.length === 0) return;

    setIsProcessing(true);
    const toastId = toast.loading("Uploading URLs to queue...");

    try {
      // Prepare payload for bulk insert
      // Note: Table schema uses 'urls' (plural) for the column name based on screenshot
      const payload = urls.map((url) => ({
        urls: url,
        status: "pending",
        mode: mode, // Save the selected mode
      }));

      // Bulk insert into Supabase
      const { error } = await supabase.from("temp_req_table").insert(payload);

      if (error) throw error;

      toast.success("URLs uploaded successfully!", { id: toastId });
      toast(
        "Please wait a few minutes before reloading the dashboard. Categorization takes some time.",
        {
          duration: 6000,
          icon: "⏳",
        }
      );

      // Reset state
      setUrls([]);
    } catch (error) {
      console.error("Error uploading to queue:", error);
      toast.error(`Upload failed: ${error.message}`, { id: toastId });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <Toaster position="top-right" />
      <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-md p-6">
        <h1 className="text-2xl font-bold mb-6 text-gray-800">
          Automation Dashboard
        </h1>

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {/* File Upload */}
          <div className="col-span-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Upload CSV
            </label>
            <input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
          </div>

          {/* Mode Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mode
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
            >
              <option value="playwright">Playwright (Backend)</option>
              <option value="extension">Extension (Stealth)</option>
            </select>
          </div>

          {/* Action Button */}
          <div className="flex items-end">
            <button
              onClick={startProcessing}
              disabled={urls.length === 0 || isProcessing}
              className={`w-full py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white ${
                urls.length === 0 || isProcessing
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700"
              }`}
            >
              {isProcessing ? "Uploading..." : "Start"}
            </button>
          </div>
        </div>

        {/* Dashboard Component (Direct DB View) */}
        <Dashboard />
      </div>
    </div>
  );
}

export default App;

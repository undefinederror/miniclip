import { useEffect, useState, useRef } from "react";
import { PinIcon } from "./PinIcon";

// Interface definitions moved to vite-env.d.ts

function App() {
  const [items, setItems] = useState<ClipboardItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [search, setSearch] = useState("");
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load items from DB
  const refreshItems = async () => {
    try {
      const history = await window.electronAPI.getHistory();
      setItems(history);
    } catch (err) {
      console.error("Failed to load history:", err);
    }
  };

  const focusInput = () => {
    setSelectedIndex(-1);
    inputRef.current?.focus();
  };

  useEffect(() => {
    refreshItems();

    // Listen for clipboard changes
    // returns a cleanup function
    const unsubscribeClipboard = window.electronAPI.onClipboardChange(() => {
      refreshItems();
    });

    const unsubscribeSettings = window.electronAPI.onSettingsChanged(() => {
      refreshItems();
    });

    const unsubscribeWindowHidden = window.electronAPI.onWindowHidden(() => {
      setSearch("");
      setSelectedIndex(-1);
      listRef.current?.scrollTo({ top: 0 });
    });

    window.addEventListener("focus", focusInput);

    return () => {
      unsubscribeClipboard();
      unsubscribeSettings();
      unsubscribeWindowHidden();
      window.removeEventListener("focus", focusInput);
    };
  }, []);

  const filteredItems = items.filter((item) => {
    if (item.content_type === "image") {
      return !search;
    }
    return item.content.toLowerCase().includes(search.toLowerCase());
  });

  const handleSelectItem = async (item: ClipboardItem) => {
    try {
      // Pass the item ID to the main process
      // The main process will handle both text and image copying logic
      await window.electronAPI.copyToClipboard(item.id);

      // The clipboard monitor detects the re-written content and dedupes it
      // against history: an existing unpinned row is bumped to the top (a
      // pinned row stays put) and no duplicate is created. It then fires
      // onClipboardChange, which triggers refreshItems() automatically.

      const settings = await window.electronAPI.getSettings();
      if (settings.autoCloseOnSelect) {
        await window.electronAPI.hideWindow();
      }
    } catch (err) {
      console.error("Failed to select item:", err);
    }
  };

  const handleTogglePin = async (id: number) => {
    try {
      await window.electronAPI.togglePin(id);
      await refreshItems();
    } catch (err) {
      console.error("Failed to toggle pin:", err);
    }
  };

  const handleDeleteItem = async (id: number) => {
    try {
      await window.electronAPI.deleteHistoryItem(id);
      await refreshItems();
      // Adjust selection if it was the last item
      setSelectedIndex((prev) => {
        if (prev >= filteredItems.length - 1) {
          return Math.max(-1, filteredItems.length - 2);
        }
        return prev;
      });
    } catch (err) {
      console.error("Failed to delete item:", err);
    }
  };

  const handleClearHistory = async (scope: "unpinned" | "all") => {
    if (
      !window.confirm(
        `Clear ${scope === "unpinned" ? "unpinned" : "all"} history?`,
      )
    )
      return;
    try {
      await window.electronAPI.clearHistory(scope);
      setSelectedIndex(-1);
      await refreshItems();
    } catch (err) {
      console.error("Failed to clear history:", err);
    }
  };

  // Handle Keyboard Navigation
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        await window.electronAPI.hideWindow();
      }

      if (e.key === "ArrowDown") {
        inputRef.current?.blur();
        setSelectedIndex((prev) => {
          if (prev === -1 || prev === filteredItems.length - 1) return 0;
          return Math.min(prev + 1, filteredItems.length - 1);
        });
      } else if (e.key === "ArrowUp") {
        inputRef.current?.blur();
        setSelectedIndex((prev) => {
          if (prev === 0) focusInput();
          if (prev === -1) return filteredItems.length - 1;
          return Math.max(prev - 1, 0);
        });
      }

      if (document.activeElement === inputRef.current) return;

      if (e.key === "Enter") {
        const item = filteredItems[selectedIndex];
        if (item) {
          handleSelectItem(item);
        }
      } else if (e.key === "Delete") {
        const item = filteredItems[selectedIndex];
        if (item) {
          handleDeleteItem(item.id);
        }
      } else if (e.key === "p") {
        const item = filteredItems[selectedIndex];
        if (item) {
          handleTogglePin(item.id);
        }
      } else if (e.key === "/") {
        e.preventDefault();
        focusInput();
      } else if (e.key === "ArrowRight") {
        listRef.current?.children
          .item(selectedIndex)
          ?.querySelector("[data-type=text]")
          ?.classList.remove("line-clamp-4");
      } else if (e.key === "ArrowLeft") {
        listRef.current?.children
          .item(selectedIndex)
          ?.querySelector("[data-type=text]")
          ?.classList.add("line-clamp-4");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filteredItems, selectedIndex]);

  // Scroll current item into view
  useEffect(() => {
    if (listRef.current && selectedIndex !== -1) {
      const el = listRef.current.children[selectedIndex] as HTMLElement;
      if (el) {
        el.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="h-screen w-full bg-gnome-bg text-gnome-text flex flex-col overflow-hidden font-sans">
      <div className="p-3 flex flex-col flex-1 overflow-hidden gap-4">
        <div className="flex items-center justify-between gap-2 text-xs text-gnome-text-dim">
          <span>
            {items.length} items:{" "}
            {formatSize(
              items.reduce((sum, item) => sum + item.content_size, 0),
            )}
          </span>
          <span className="flex gap-1">
            <button
              className="px-2 py-1 cursor-pointer rounded border border-gnome-border/50 bg-gnome-surface/70 text-gnome-text-dim hover:bg-gnome-surface hover:text-gnome-accent"
              onClick={() => handleClearHistory("unpinned")}
            >
              Clear unpinned
            </button>
            <button
              className="px-2 py-1 cursor-pointer rounded border border-gnome-border/50 bg-gnome-surface/70 text-gnome-text-dim hover:bg-gnome-surface hover:text-gnome-accent"
              onClick={() => handleClearHistory("all")}
            >
              Clear all
            </button>
          </span>
        </div>

        <input
          ref={inputRef}
          type="text"
          className="w-full bg-gnome-input border border-gnome-border rounded-lg p-2.5 text-gnome-text focus:outline-none focus:ring-2 focus:ring-gnome-accent/50 transition-all shadow-sm"
          placeholder="Search clipboard history..."
          value={search}
          onFocus={() => setSelectedIndex(-1)}
          onChange={(e) => {
            setSearch(e.target.value);
            setSelectedIndex(-1);
          }}
          autoFocus
        />

        <ul ref={listRef} className="flex-1 overflow-y-auto space-y-1.5 pr-2">
          {filteredItems.map((item, index) => (
            <li
              key={item.id}
              className={`p-2 rounded-lg cursor-pointer transition-all break-words border ${
                index === selectedIndex
                  ? "outline-2 -outline-offset-2 outline-orange-500 border-transparent shadow-md bg-gnome-surface"
                  : "bg-gnome-surface hover:bg-gnome-surface/80 text-gnome-text-dim border-gnome-border/50"
              }`}
              onClick={() => {
                setSelectedIndex(index);
                handleSelectItem(item);
              }}
            >
              <div className="relative">
                {item.content_type === "image" ? (
                  <img
                    src={item.content}
                    alt="Clipboard image"
                    className="max-w-full h-auto rounded"
                  />
                ) : (
                  <div
                    data-type="text"
                    className="text-sm font-medium line-clamp-4 break-all text-gnome-text whitespace-pre-wrap"
                  >
                    {item.content}
                  </div>
                )}

                <div
                  className={`cursor-auto absolute ${item.content_type === "image" ? "bottom-1" : "-bottom-1"} -right-1 flex items-center gap-1`}
                >
                  <span className="bg-black/60 text-white text-[10px] px-1 py-0.5 rounded flex align-center leading-none">
                    {formatSize(item.content_size)}{" "}
                  </span>
                  <button
                    className={`group cursor-pointer`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTogglePin(item.id);
                    }}
                    title={item.pinned ? "Unpin item" : "Pin item"}
                  >
                    <PinIcon pinned={item.pinned} />
                  </button>
                </div>
              </div>
            </li>
          ))}
          {filteredItems.length === 0 && (
            <div className="text-center text-gnome-text-dim mt-10">
              No items found.
            </div>
          )}
        </ul>

        <div className="text-[10px] text-gnome-text-dim flex justify-center flex-wrap gap-2 uppercase tracking-wider font-semibold opacity-70">
          <span className="whitespace-nowrap">
            <span className="bg-gnome-border/70 px-1 py-0.5 rounded mx-1">
              ⇑⇓
            </span>{" "}
            navigate
          </span>
          <span className="whitespace-nowrap">
            <span className="bg-gnome-border/70 px-1 py-0.5 rounded mx-1">
              ⇒
            </span>{" "}
            expand
          </span>
          <span className="whitespace-nowrap">
            <span className="bg-gnome-border/70 px-1 py-0.5 rounded mx-1">
              ⇐
            </span>{" "}
            contract
          </span>
          <span className="whitespace-nowrap">
            <span className="bg-gnome-border/70 px-1 py-0.5 rounded mx-1">
              Enter
            </span>{" "}
            select
          </span>
          <span className="whitespace-nowrap">
            <span className="bg-gnome-border/70 px-1 py-0.5 rounded ml-1">
              Canc
            </span>{" "}
            delete
          </span>
          <span className="whitespace-nowrap">
            <span className="bg-gnome-border/70 px-1 py-0.5 rounded ml-1">
              p
            </span>{" "}
            pin
          </span>
          <span className="whitespace-nowrap">
            <span className="bg-gnome-border/70 px-1 py-0.5 rounded mx-1">
              /
            </span>{" "}
            search
          </span>
        </div>
      </div>
    </div>
  );
}

export default App;

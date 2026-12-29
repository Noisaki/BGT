import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Loader2,
  Megaphone,
  PartyPopper,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings2,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  CATALOG_STATUS_LABELS,
  buildCatalogAnnounceCandidate,
  clearCatalogOverride,
  inferInitialOverrideFromGame,
  removeCatalogGameFromPoll,
  saveCatalogOverride,
  subscribeCatalogOverrides,
  toSafeCatalogKey,
  triggerDiscordVoteBoardSync,
  upsertCatalogGameToPoll,
  type CatalogAdminOverride,
  type CatalogOverrideMap,
} from '../lib/catalogAdminConfig';
import type { DiscordAnnounceType } from '../lib/discordAnnounce';
import { isVerifiedVoteAdmin } from '../lib/rules';
import type { ThaiModHubGame } from '../lib/thaiModHubCatalog';
import type { ProjectStatus } from '../lib/types';
import {
  DiscordAnnounceModal,
  type DiscordAnnounceCandidate,
} from './DiscordAnnounceModal';
import { SmartImage } from './SmartImage';

const STATUS_OPTIONS: readonly ProjectStatus[] = [
  'updating',
  'updated',
  'released',
  'translating',
  'qc',
  'testing',
  'paused',
  'completed',
];

export function CatalogAdminControls() {
  const { currentUser, catalogGames, showToast } = useApp();
  const isAdmin = isVerifiedVoteAdmin(currentUser);

  const [overrides, setOverrides] = useState<CatalogOverrideMap>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  // Editor draft state for the currently selected Catalog game
  const [draftStatus, setDraftStatus] = useState<ProjectStatus>('released');
  const [draftStatusLabel, setDraftStatusLabel] = useState('');
  const [draftProgressText, setDraftProgressText] = useState('100');
  const [draftIsNewUpdate, setDraftIsNewUpdate] = useState(false);
  const [draftIncludeInPoll, setDraftIncludeInPoll] = useState(false);
  const [draftNote, setDraftNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [syncingPoll, setSyncingPoll] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Connected directly to the existing BGT-Core DiscordAnnounceModal
  const [announceCandidate, setAnnounceCandidate] =
    useState<DiscordAnnounceCandidate | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    return subscribeCatalogOverrides(setOverrides);
  }, [isAdmin]);

  // Select first game when opening the modal
  useEffect(() => {
    if (!modalOpen) return;
    if (selectedId && catalogGames.some((g) => g.id === selectedId)) return;
    if (catalogGames.length > 0) {
      setSelectedId(catalogGames[0].id);
    }
  }, [catalogGames, modalOpen, selectedId]);

  const selectedGame: ThaiModHubGame | null = useMemo(
    () => catalogGames.find((g) => g.id === selectedId) || null,
    [catalogGames, selectedId]
  );

  // Hydrate editor fields when selected game or its saved override changes
  useEffect(() => {
    if (!selectedGame) return;
    const saved = overrides[toSafeCatalogKey(selectedGame.id)];
    const source = saved || inferInitialOverrideFromGame(selectedGame);
    setDraftStatus(source.status);
    setDraftStatusLabel(source.statusLabel);
    setDraftProgressText(String(source.progress));
    setDraftIsNewUpdate(source.isNewUpdate);
    setDraftIncludeInPoll(source.includeInPoll);
    setDraftNote(source.note);
    setStatusFeedback(null);
  }, [overrides, selectedGame]);

  // ESC closes only the top-most modal cleanly
  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !announceCandidate && !saving && !syncingPoll) {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [announceCandidate, modalOpen, saving, syncingPoll]);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalogGames;
    return catalogGames.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.developer.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.version.toLowerCase().includes(q)
    );
  }, [catalogGames, search]);

  const overrideSummary = useMemo(() => {
    const entries = Object.values(overrides);
    return {
      configuredCount: entries.length,
      pollCount: entries.filter((item) => item.includeInPoll).length,
      updatingCount: entries.filter((item) => item.isNewUpdate || item.status === 'updating').length,
    };
  }, [overrides]);

  if (!isAdmin) return null;

  const selectedSafeKey = selectedGame ? toSafeCatalogKey(selectedGame.id) : '';
  const selectedSaved = selectedSafeKey ? overrides[selectedSafeKey] : undefined;
  const draftProgress = Math.max(0, Math.min(100, parseInt(draftProgressText, 10) || 0));

  const buildCurrentDraft = (): CatalogAdminOverride | null => {
    if (!selectedGame) return null;
    return {
      gameId: selectedGame.id,
      title: selectedGame.name.slice(0, 120),
      status: draftStatus,
      statusLabel: draftStatusLabel.trim().slice(0, 48),
      progress: draftProgress,
      isNewUpdate: draftIsNewUpdate,
      includeInPoll: draftIncludeInPoll,
      pollWishId: selectedSaved?.pollWishId || '',
      note: draftNote.trim().slice(0, 400),
      updatedAt: Date.now(),
    };
  };

  const handleSave = async () => {
    if (!selectedGame) return;
    const draft = buildCurrentDraft();
    if (!draft) return;

    setSaving(true);
    setStatusFeedback(null);
    let nextPollWishId = selectedSaved?.pollWishId || '';

    if (draft.includeInPoll) {
      const pollRes = await upsertCatalogGameToPoll(selectedGame, draft);
      if (!pollRes.ok) {
        setSaving(false);
        setStatusFeedback({ kind: 'err', text: pollRes.error || 'เพิ่มเกมเข้าโพลไม่สำเร็จ' });
        return;
      }
      nextPollWishId = pollRes.wishId || nextPollWishId;
    } else if (selectedSaved?.pollWishId) {
      const removeRes = await removeCatalogGameFromPoll(selectedSaved.pollWishId);
      if (!removeRes.ok) {
        setSaving(false);
        setStatusFeedback({ kind: 'err', text: removeRes.error || 'นำเกมออกจากโพลไม่สำเร็จ' });
        return;
      }
      nextPollWishId = '';
    }

    const saveRes = await saveCatalogOverride(selectedGame.id, {
      ...draft,
      pollWishId: nextPollWishId,
    });
    setSaving(false);

    if (!saveRes.ok) {
      setStatusFeedback({ kind: 'err', text: saveRes.error || 'บันทึกสถานะไม่สำเร็จ' });
      return;
    }

    const msg = draft.includeInPoll
      ? `บันทึกสถานะและเปิดโพล "${selectedGame.name}" เรียบร้อยแล้ว`
      : `บันทึกสถานะอัปเดต "${selectedGame.name}" เรียบร้อยแล้ว`;
    setStatusFeedback({ kind: 'ok', text: msg });
    showToast(`✅ ${msg}`);
  };

  const handleClearOverride = async () => {
    if (!selectedGame || !selectedSaved) return;
    setSaving(true);
    setStatusFeedback(null);
    if (selectedSaved.pollWishId) {
      await removeCatalogGameFromPoll(selectedSaved.pollWishId);
    }
    const res = await clearCatalogOverride(selectedGame.id);
    setSaving(false);
    if (!res.ok) {
      setStatusFeedback({ kind: 'err', text: res.error || 'ล้างค่าที่กำหนดไม่สำเร็จ' });
      return;
    }
    const msg = `ล้างค่าที่กำหนดเองของ "${selectedGame.name}" แล้ว`;
    setStatusFeedback({ kind: 'ok', text: msg });
    showToast(msg);
  };

  const handleSyncVoteBoard = async (forceNew = false) => {
    setSyncingPoll(true);
    setStatusFeedback(null);
    const res = await triggerDiscordVoteBoardSync({ forceNew });
    setSyncingPoll(false);
    if (!res.ok) {
      const errMsg = res.error || 'ซิงก์บอร์ดโหวต Discord ไม่สำเร็จ';
      setStatusFeedback({ kind: 'err', text: errMsg });
      showToast(`⚠️ ${errMsg}`);
      return;
    }
    const okMsg = res.message || 'ซิงก์บอร์ดโหวต Discord สำเร็จแล้ว!';
    setStatusFeedback({ kind: 'ok', text: okMsg });
    showToast(`✅ ${okMsg}`);
  };

  const handleOpenBgtCoreModal = (announceType?: DiscordAnnounceType) => {
    if (!selectedGame) return;
    const draft = buildCurrentDraft();
    setAnnounceCandidate(buildCatalogAnnounceCandidate(selectedGame, draft, announceType));
  };

  return (
    <>
      {/* Admin-only compact bar inside Catalog section */}
      <div className="mt-4 rounded-2xl border border-indigo-400/35 bg-gradient-to-r from-indigo-500/8 via-white to-violet-500/8 dark:from-indigo-500/12 dark:via-[#111A2E] dark:to-violet-500/12 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
            <Settings2 className="w-4 h-4 shrink-0" />
            <span>เครื่องมือแอดมิน Catalog</span>
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            กำหนดสถานะอัปเดต {overrideSummary.configuredCount} เกม • อยู่ในโพล{' '}
            {overrideSummary.pollCount} เกม
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={syncingPoll}
            onClick={() => void handleSyncVoteBoard(false)}
            className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-400/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
          >
            {syncingPoll ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>ซิงก์โพล Discord</span>
          </button>
          <button
            type="button"
            disabled={catalogGames.length === 0}
            onClick={() => setModalOpen(true)}
            className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors shadow-sm"
          >
            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
            <span>แก้ไขสถานะ / กำหนดโพลเกม</span>
          </button>
        </div>
      </div>

      {/* Dedicated Catalog Admin Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-admin-modal-title"
          onClick={() => {
            if (!saving && !syncingPoll) setModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-3xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111A2E] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-indigo-600 dark:text-indigo-400">
                  <Settings2 className="w-3.5 h-3.5 shrink-0" />
                  <span>CATALOG ADMIN • STATUS &amp; POLL MANAGER</span>
                </div>
                <h2
                  id="catalog-admin-modal-title"
                  className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white mt-0.5 leading-snug"
                >
                  แก้ไขสถานะอัปเดต &amp; กำหนดโพลเกมใน Catalog
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  บันทึกสถานะอัปเดตเกม ซิงก์ขึ้นโพล Discord และส่งประกาศผ่านหน้าต่าง BGT-Core เดิมได้ทันที
                </p>
              </div>
              <button
                type="button"
                disabled={saving || syncingPoll}
                onClick={() => setModalOpen(false)}
                aria-label="ปิดหน้าต่างจัดการ Catalog"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bgt-scroll p-4 sm:p-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left: Game Picker */}
                <div className="lg:col-span-5 space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="ค้นหาชื่อเกม / ผู้พัฒนา / เวอร์ชัน..."
                      className="min-h-[40px] w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  <div className="space-y-1.5 max-h-[52vh] overflow-y-auto bgt-scroll pr-1">
                    {filteredGames.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        ไม่พบเกมใน Catalog ที่ตรงกับคำค้นหา
                      </div>
                    ) : (
                      filteredGames.map((g) => {
                        const ov = overrides[toSafeCatalogKey(g.id)];
                        const active = g.id === selectedId;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setSelectedId(g.id)}
                            className={`w-full text-left flex items-center gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                              active
                                ? 'border-indigo-500 bg-indigo-500/12 ring-2 ring-indigo-500/20'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-indigo-400/50'
                            }`}
                          >
                            <div className="w-16 h-10 rounded-lg overflow-hidden bg-slate-900 shrink-0">
                              <SmartImage
                                src={g.bannerUrl || g.iconUrl}
                                alt={g.name}
                                fallbackLabel={g.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                                {g.name}
                              </div>
                              <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                                {g.version && <span className="font-num font-semibold">{g.version}</span>}
                                {ov && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                                    {ov.statusLabel || CATALOG_STATUS_LABELS[ov.status]}
                                  </span>
                                )}
                                {ov?.isNewUpdate && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-700 dark:text-amber-300 font-bold">
                                    NEW
                                  </span>
                                )}
                                {ov?.includeInPoll && (
                                  <span className="px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-700 dark:text-violet-300 font-bold">
                                    อยู่ในโพล
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right: Selected Game Editor */}
                <div className="lg:col-span-7 space-y-4">
                  {!selectedGame ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                      เลือกเกมจากรายการด้านซ้ายเพื่อแก้ไขสถานะอัปเดตและกำหนดโพล
                    </div>
                  ) : (
                    <>
                      {/* Selected game preview card */}
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3 flex items-center gap-3.5">
                        <div className="w-24 aspect-[16/10] rounded-xl overflow-hidden bg-slate-900 shrink-0">
                          <SmartImage
                            src={selectedGame.bannerUrl || selectedGame.iconUrl}
                            alt={selectedGame.name}
                            fallbackLabel={selectedGame.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                            {selectedGame.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {selectedGame.developer || selectedGame.category}
                            {selectedGame.version ? ` • ${selectedGame.version}` : ''}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              สถานะเดิม: {selectedGame.status || '-'}
                            </span>
                            {selectedSaved && (
                              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                บันทึกค่าแอดมินแล้ว
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Status & Progress */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-6 space-y-1.5">
                          <label
                            htmlFor="cat-adm-status"
                            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                          >
                            สถานะอัปเดตของเกม
                          </label>
                          <select
                            id="cat-adm-status"
                            value={draftStatus}
                            onChange={(e) => {
                              const next = e.target.value as ProjectStatus;
                              setDraftStatus(next);
                              if (
                                (next === 'completed' || next === 'released' || next === 'updated') &&
                                draftProgress < 100
                              ) {
                                setDraftProgressText('100');
                              }
                            }}
                            className="min-h-[40px] w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {CATALOG_STATUS_LABELS[opt]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-3 space-y-1.5">
                          <label
                            htmlFor="cat-adm-progress"
                            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                          >
                            ความคืบหน้า (%)
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              id="cat-adm-progress"
                              type="text"
                              inputMode="numeric"
                              value={draftProgressText}
                              onChange={(e) =>
                                setDraftProgressText(e.target.value.replace(/[^\d]/g, '').slice(0, 3))
                              }
                              onBlur={() => setDraftProgressText(String(draftProgress))}
                              className="min-h-[40px] w-full px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-num text-center text-slate-900 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => setDraftProgressText('100')}
                              className="min-h-[40px] px-2 rounded-xl border border-amber-400/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10.5px] font-bold font-num cursor-pointer shrink-0"
                            >
                              100%
                            </button>
                          </div>
                        </div>

                        <div className="sm:col-span-3 space-y-1.5">
                          <label
                            htmlFor="cat-adm-label"
                            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                          >
                            ป้ายสถานะย่อ
                          </label>
                          <input
                            id="cat-adm-label"
                            type="text"
                            maxLength={48}
                            value={draftStatusLabel}
                            onChange={(e) => setDraftStatusLabel(e.target.value)}
                            placeholder="เช่น อัปเดต v1.2"
                            className="min-h-[40px] w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>

                      {/* Toggles: Update badge & Poll inclusion */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftIsNewUpdate}
                            onChange={(e) => setDraftIsNewUpdate(e.target.checked)}
                            className="mt-0.5 accent-amber-500 w-4 h-4 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span>ติดป้ายอัปเดตใหม่ (NEW)</span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                              ใช้ระบุว่าเกมนี้เพิ่งอัปเดตแพตช์หรือกำลังเตรียมอัปเดต
                            </p>
                          </div>
                        </label>

                        <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftIncludeInPoll}
                            onChange={(e) => setDraftIncludeInPoll(e.target.checked)}
                            className="mt-0.5 accent-violet-500 w-4 h-4 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                              <BarChart3 className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                              <span>กำหนดขึ้นโพลโหวตเกม</span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                              ซิงก์ชื่อเกมและรายละเอียดขึ้นกระดานโหวตและโพล Discord อัตโนมัติ
                            </p>
                          </div>
                        </label>
                      </div>

                      {/* Note */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="cat-adm-note"
                            className="text-xs font-bold text-slate-700 dark:text-slate-200"
                          >
                            หมายเหตุอัปเดต / รายละเอียดโพล
                          </label>
                          <span className="text-[11px] font-num text-slate-400">
                            {draftNote.length}/400
                          </span>
                        </div>
                        <textarea
                          id="cat-adm-note"
                          rows={3}
                          maxLength={400}
                          value={draftNote}
                          onChange={(e) => setDraftNote(e.target.value)}
                          placeholder="เช่น กำลังอัปเดตแพตช์รองรับเวอร์ชันใหม่ หรือโหวตให้แปลตอนพิเศษต่อ..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y leading-relaxed"
                        />
                      </div>

                      {/* Save + Poll Sync row */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={saving || syncingPoll}
                          onClick={() => void handleSave()}
                          className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
                        >
                          {saving ? (
                            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          ) : (
                            <Save className="w-4 h-4 shrink-0" />
                          )}
                          <span>บันทึกสถานะ &amp; โพล</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving || syncingPoll}
                          onClick={() => void handleSyncVoteBoard(false)}
                          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-400/50 bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${syncingPoll ? 'animate-spin' : ''}`} />
                          <span>อัปเดตโพล Discord เดิม</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving || syncingPoll}
                          onClick={() => void handleSyncVoteBoard(true)}
                          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span>โพสต์โพลใหม่</span>
                        </button>
                        {selectedSaved && (
                          <button
                            type="button"
                            disabled={saving || syncingPoll}
                            onClick={() => void handleClearOverride()}
                            title="ล้างค่าที่กำหนดเอง"
                            className="min-h-[42px] inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-semibold cursor-pointer disabled:opacity-60 transition-colors ml-auto"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>ล้างค่า</span>
                          </button>
                        )}
                      </div>

                      {/* Connect directly to existing BGT-Core DiscordAnnounceModal */}
                      <div className="rounded-2xl border border-indigo-400/35 bg-indigo-500/8 dark:bg-indigo-500/12 p-3.5 space-y-2.5">
                        <div className="text-xs font-bold text-indigo-800 dark:text-indigo-200 flex items-center gap-1.5">
                          <Megaphone className="w-3.5 h-3.5 shrink-0" />
                          <span>เชื่อมต่อ Modal BGT-Core เดิม (ส่งประกาศลง Discord พร้อมภาพปกเกม)</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenBgtCoreModal(
                                draftStatus === 'updating' ? 'version_update' : 'progress_update'
                              )
                            }
                            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-bold cursor-pointer transition-colors"
                          >
                            <Megaphone className="w-3.5 h-3.5 shrink-0" />
                            <span>ประกาศอัปเดต</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenBgtCoreModal('next_project')}
                            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold cursor-pointer transition-colors"
                          >
                            <Target className="w-3.5 h-3.5 shrink-0" />
                            <span>โปรเจกต์ต่อไป</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenBgtCoreModal('released')}
                            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                          >
                            <PartyPopper className="w-3.5 h-3.5 shrink-0" />
                            <span>ฉลอง 100%</span>
                          </button>
                        </div>
                      </div>

                      {statusFeedback && (
                        <div
                          className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 leading-relaxed ${
                            statusFeedback.kind === 'ok'
                              ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200'
                              : 'border-rose-500/40 bg-rose-500/12 text-rose-700 dark:text-rose-200'
                          }`}
                        >
                          {statusFeedback.kind === 'ok' ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          )}
                          <span>{statusFeedback.text}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Existing BGT-Core DiscordAnnounceModal (unchanged) */}
      <DiscordAnnounceModal
        candidate={announceCandidate}
        onClose={() => setAnnounceCandidate(null)}
        onSuccess={(msg) => showToast(`✅ ${msg}`)}
      />
    </>
  );
}

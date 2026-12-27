import { useState } from 'react';
import { Check, Copy, Link2, LogOut, ShieldCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

/**
 * Generates safe Firebase Realtime Database rules scoped to the linked admin UID.
 * Never opens public `.write: true`.
 */
function buildFirebaseRulesForUid(rawUid: string): string {
  const safeUid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const adminExpr = safeUid
    ? `(auth.token.admin === true || auth.uid === "${safeUid}")`
    : 'auth.token.admin === true';

  return JSON.stringify(
    {
      rules: {
        bgt_hearts: {
          '.read': true,
          '.write':
            'newData.isNumber() && (!data.exists() || (newData.val() >= data.val() && newData.val() <= data.val() + 50))',
        },
        itch_stats: { '.read': true, '.write': false },
        event_archives: { '.read': true, '.write': false },
        users: {
          '.read': true,
          $uid: {
            '.read': true,
            '.write': `auth != null && ($uid === 'g_' + auth.uid || $uid === 'fb_' + auth.uid || ${adminExpr})`,
            roleTier: {
              '.validate': `!newData.exists() || ${adminExpr} || newData.val() === data.val() || (newData.val() === 0 && !data.exists())`,
            },
            roles: {
              '.validate': `!newData.exists() || ${adminExpr} || newData.val() === data.val()`,
            },
            donateAmount: {
              '.validate': `!newData.exists() || ${adminExpr} || newData.val() === data.val() || (newData.val() === 0 && !data.exists())`,
            },
            profileBanned: {
              '.validate': `!newData.exists() || ${adminExpr} || newData.val() === data.val()`,
            },
            devSupporter: {
              '.validate': `!newData.exists() || ${adminExpr} || newData.val() === data.val()`,
            },
            autoClickTier: {
              '.validate': `!newData.exists() || ${adminExpr} || newData.val() === data.val()`,
            },
            customName: {
              '.validate': '!newData.exists() || (newData.isString() && newData.val().length <= 40)',
            },
            bio: {
              '.validate': '!newData.exists() || (newData.isString() && newData.val().length <= 240)',
            },
            customAvatar: {
              '.validate': "!newData.exists() || (newData.isString() && newData.val().length <= 180000 && (newData.val() === '' || newData.val().matches(/^(https?:\\/\\/|images\\/|data:image\\/(png|jpeg|jpg|webp|gif);base64,)/)))",
            },
            banner: {
              '.validate': "!newData.exists() || (newData.isString() && newData.val().length <= 350000 && (newData.val() === '' || newData.val().matches(/^(https?:\\/\\/|images\\/|data:image\\/(png|jpeg|jpg|webp|gif);base64,)/)))",
            },
            cardBg: {
              '.validate': "!newData.exists() || (newData.isString() && newData.val().length <= 350000 && (newData.val() === '' || newData.val().matches(/^(https?:\\/\\/|images\\/|data:image\\/(png|jpeg|jpg|webp|gif);base64,)/)))",
            },
            pawPoints: {
              '.validate':
                'newData.isNumber() && newData.val() >= 0 && (!data.exists() ? newData.val() <= 1000 : newData.val() <= data.val() + 3000)',
            },
            xmasInbox: {
              $giftId: {
                '.write': `auth != null && !data.exists() && (newData.child('fromUid').val() === 'g_' + auth.uid || newData.child('fromUid').val() === 'fb_' + auth.uid || ${adminExpr}) && newData.child('fromName').isString() && newData.child('fromName').val().length <= 40 && newData.child('pts').isNumber() && newData.child('pts').val() >= 1 && newData.child('pts').val() <= 200 && newData.child('opened').val() === false && (!newData.child('wishMsg').exists() || (newData.child('wishMsg').isString() && newData.child('wishMsg').val().length <= 120))`,
              },
            },
          },
        },
        donate_slips: {
          '.read': `auth != null && ${adminExpr}`,
          $slipId: {
            '.write': `(auth != null && !data.exists() && (newData.child('uid').val() === 'g_' + auth.uid || newData.child('uid').val() === 'fb_' + auth.uid) && newData.child('name').isString() && newData.child('name').val().length <= 40 && (!newData.child('note').exists() || (newData.child('note').isString() && newData.child('note').val().length <= 200)) && newData.child('status').val() === 'pending' && newData.child('amount').isNumber() && newData.child('amount').val() > 0 && newData.child('amount').val() <= 1000000 && newData.child('imageData').isString() && newData.child('imageData').val().length <= 400000 && newData.child('imageData').val().matches(/^data:image\\/(png|jpeg|jpg|webp|gif);base64,/)) || (auth != null && ${adminExpr})`,
          },
        },
        game_requests: {
          '.read': true,
          $wishId: {
            '.write': `auth != null && ((!data.exists() && (newData.child('byUid').val() === 'g_' + auth.uid || newData.child('byUid').val() === 'fb_' + auth.uid || ${adminExpr})) || ${adminExpr})`,
            title: { '.validate': 'newData.isString() && newData.val().length >= 1 && newData.val().length <= 120' },
            note: { '.validate': '!newData.exists() || (newData.isString() && newData.val().length <= 400)' },
            url: {
              '.validate': "!newData.exists() || (newData.isString() && newData.val().length <= 500 && (newData.val() === '' || newData.val().matches(/^https?:\\/\\//)))",
            },
            cover: {
              '.validate': "!newData.exists() || (newData.isString() && newData.val().length <= 400000 && (newData.val() === '' || newData.val().matches(/^(https?:\\/\\/|images\\/|data:image\\/(png|jpeg|jpg|webp|gif);base64,)/)))",
            },
            votes: {
              '.write':
                'auth != null && data.exists() && newData.isNumber() && newData.val() >= data.val() && newData.val() <= data.val() + 1',
              '.validate': 'newData.isNumber() && newData.val() >= 0',
            },
          },
        },
        translation_projects: {
          '.read': true,
          $projId: {
            '.write': `auth != null && ${adminExpr}`,
            hypeCount: {
              '.write':
                'newData.isNumber() && (!data.exists() || (newData.val() >= data.val() && newData.val() <= data.val() + 5))',
            },
          },
        },
        developers: {
          '.read': true,
          $devId: {
            '.write': `auth != null && ${adminExpr}`,
            hearts: {
              '.write':
                'auth != null && newData.isNumber() && (!data.exists() || (newData.val() >= data.val() && newData.val() <= data.val() + 5))',
            },
            comments: {
              $commentId: {
                '.write':
                  `(auth != null && !data.exists() && (newData.child('uid').val() === 'g_' + auth.uid || newData.child('uid').val() === 'fb_' + auth.uid || ${adminExpr}) && newData.child('name').isString() && newData.child('name').val().length >= 1 && newData.child('name').val().length <= 40 && newData.child('text').isString() && newData.child('text').val().length >= 1 && newData.child('text').val().length <= 300 && newData.child('ts').isNumber() && (!newData.child('avatar').exists() || (newData.child('avatar').isString() && newData.child('avatar').val().length <= 180000 && (newData.child('avatar').val() === '' || newData.child('avatar').val().matches(/^(https?:\\/\\/|images\\/|data:image\\/(png|jpeg|jpg|webp|gif);base64,)/))))) || (auth != null && ${adminExpr} && !newData.exists())`,
              },
            },
          },
        },
        siteConfig: {
          '.read': true,
          '.write': `auth != null && ${adminExpr}`,
        },
        posts: {
          '.read': true,
          $postId: {
            '.write': `auth != null && ${adminExpr}`,
            title: { '.validate': 'newData.isString() && newData.val().length >= 1 && newData.val().length <= 160' },
            body: { '.validate': '!newData.exists() || (newData.isString() && newData.val().length <= 2000)' },
          },
        },
        quizQuestions: {
          '.read': true,
          $qid: {
            '.write': `auth != null && ${adminExpr}`,
            prompt: { '.validate': 'newData.isString() && newData.val().length >= 1 && newData.val().length <= 220' },
            timeLimitSec: { '.validate': 'newData.isNumber() && newData.val() >= 3 && newData.val() <= 180' },
            baseScore: { '.validate': 'newData.isNumber() && newData.val() >= 10 && newData.val() <= 10000' },
          },
        },
        quizSettings: {
          '.read': true,
          '.write': `auth != null && ${adminExpr}`,
          enabled: { '.validate': 'newData.isBoolean()' },
          closedMessage: { '.validate': '!newData.exists() || (newData.isString() && newData.val().length <= 200)' },
          maintenanceMode: { '.validate': '!newData.exists() || newData.isBoolean()' },
          maintenanceMessage: {
            '.validate': '!newData.exists() || (newData.isString() && newData.val().length <= 200)',
          },
          hintPenaltyPoints: {
            '.validate': '!newData.exists() || (newData.isNumber() && newData.val() >= 0 && newData.val() <= 500)',
          },
        },
        quizLeaderboard: {
          '.read': true,
          $entryId: {
            '.write':
              `(auth != null && !data.exists() && (newData.child('uid').val() === 'g_' + auth.uid || newData.child('uid').val() === 'fb_' + auth.uid || ${adminExpr}) && newData.child('totalScore').isNumber() && newData.child('totalScore').val() >= 0 && newData.child('totalScore').val() <= 500000 && newData.child('totalTimeSec').isNumber() && newData.child('totalTimeSec').val() >= 0 && newData.child('totalTimeSec').val() <= 36000 && newData.child('totalQuestions').isNumber() && newData.child('totalQuestions').val() >= 1 && newData.child('totalQuestions').val() <= 200 && newData.child('correctCount').isNumber() && newData.child('correctCount').val() >= 0 && newData.child('correctCount').val() <= newData.child('totalQuestions').val() && newData.child('name').isString() && newData.child('name').val().length >= 1 && newData.child('name').val().length <= 60 && (!newData.child('avatar').exists() || (newData.child('avatar').isString() && newData.child('avatar').val().length <= 180000 && (newData.child('avatar').val() === '' || newData.child('avatar').val().matches(/^(https?:\\/\\/|images\\/|data:image\\/(png|jpeg|jpg|webp|gif);base64,)/))))) || (auth != null && ${adminExpr} && !newData.exists())`,
          },
        },
        quizReports: {
          '.read': `auth != null && ${adminExpr}`,
          $reportId: {
            '.write': `(auth != null && !data.exists() && newData.child('questionId').isString() && newData.child('questionId').val().length >= 1 && newData.child('questionId').val().length <= 80 && newData.child('prompt').isString() && newData.child('prompt').val().length >= 1 && newData.child('prompt').val().length <= 220 && newData.child('detail').isString() && newData.child('detail').val().length <= 300) || (auth != null && ${adminExpr} && !newData.exists())`,
          },
        },
      },
    },
    null,
    2
  );
}

export function FirebaseAdminLinkCard() {
  const { firebaseAdminAuth, linkFirebaseAdminWithGoogle, unlinkFirebaseAdmin, showToast } = useApp();
  const [linking, setLinking] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);

  const handleLink = async () => {
    setLinking(true);
    try {
      await linkFirebaseAdminWithGoogle();
    } finally {
      setLinking(false);
    }
  };

  const handleCopy = async (text: string, kind: 'uid' | 'rules') => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'uid') {
        setCopiedUid(true);
        setTimeout(() => setCopiedUid(false), 1800);
        showToast('📋 คัดลอก UID เรียบร้อยแล้ว');
      } else {
        setCopiedRules(true);
        setTimeout(() => setCopiedRules(false), 1800);
        showToast('📋 คัดลอกกฎ Firebase Rules แล้ว — นำไปวางในแท็บ Rules แล้วกด Publish ได้เลย');
      }
    } catch {
      showToast('⚠️ คัดลอกอัตโนมัติไม่สำเร็จ กรุณาคลุมข้อความแล้วกดคัดลอกเองครับ');
    }
  };

  if (!firebaseAdminAuth) {
    return (
      <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2 text-sky-900 dark:text-sky-100">
          <Link2 className="w-4 h-4 shrink-0 mt-0.5 text-sky-500" />
          <div className="space-y-0.5">
            <div className="font-bold">เชื่อมบัญชี Google สำหรับซิงก์ Firebase (ทำแค่ครั้งเดียว)</div>
            <div className="text-[11px] font-normal text-sky-800/90 dark:text-sky-200/90">
              หน้าแอดมินและยศยังล็อกอินด้วย Discord เหมือนเดิมทุกอย่าง แค่กดเชื่อม Google เพื่อรับสิทธิ์เขียนขึ้น Firebase ครับ
            </div>
          </div>
        </div>
        <button
          type="button"
          id="btnLinkFirebaseGoogle"
          disabled={linking}
          onClick={() => {
            void handleLink();
          }}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-[11px] font-bold cursor-pointer"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>{linking ? 'กำลังเชื่อม...' : 'เชื่อมสิทธิ์ด้วย Google'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-2 text-emerald-900 dark:text-emerald-100 min-w-0">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
          <div className="space-y-0.5 min-w-0">
            <div className="font-bold truncate">
              เชื่อมสิทธิ์ Google แล้ว: {firebaseAdminAuth.email || firebaseAdminAuth.displayName}
            </div>
            <div className="text-[11px] text-emerald-800/90 dark:text-emerald-200/90 font-mono break-all">
              UID: {firebaseAdminAuth.uid}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            void unlinkFirebaseAdmin();
          }}
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-500/35 hover:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 text-[11px] font-semibold cursor-pointer self-start sm:self-center"
        >
          <LogOut className="w-3 h-3" />
          <span>สลับบัญชี</span>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-6">
        <button
          type="button"
          id="btnCopyFirebaseAdminUid"
          onClick={() => {
            void handleCopy(firebaseAdminAuth.uid, 'uid');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-white/70 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-900 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold cursor-pointer"
        >
          {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedUid ? 'คัดลอก UID แล้ว' : 'คัดลอก UID'}</span>
        </button>
        <button
          type="button"
          id="btnCopyFirebaseRulesForUid"
          onClick={() => {
            void handleCopy(buildFirebaseRulesForUid(firebaseAdminAuth.uid), 'rules');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
        >
          {copiedRules ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedRules ? 'คัดลอกกฎแล้ว!' : 'คัดลอกกฎ Firebase Rules (ใส่ UID ให้อัตโนมัติ)'}</span>
        </button>
      </div>
      <div className="pl-6 text-[11px] text-emerald-800/85 dark:text-emerald-200/85 space-y-1">
        <div>
          ขั้นตอนสุดท้าย: กด &quot;คัดลอกกฎ Firebase Rules&quot; → ไปที่ Firebase Console → Realtime Database → Rules → วางทับแล้วกด <strong>Publish</strong>
        </div>
        <div className="opacity-85">
          * ตรวจสอบให้แน่ใจว่าเพิ่มโดเมน <code className="px-1 rounded bg-emerald-500/15">bgt-duz.pages.dev</code> ใน <strong>Authentication → Settings → Authorized domains</strong> แล้ว (และอย่าทับกฎด้วยไฟล์จาก GitHub ที่ยังไม่มี UID ของคุณ)
        </div>
      </div>
    </div>
  );
}

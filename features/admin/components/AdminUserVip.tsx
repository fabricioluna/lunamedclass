import React, { useEffect, useState } from 'react';
import { Crown, Loader2, RotateCcw } from 'lucide-react';
import type { UserProfile } from '../../../services/authService';
import { setUserPeriodChanges } from '../../../services/authService';
import { grantVip, listVips, revokeVip, type VipRecord } from '../../../services/vipService';
import { getProfileOnce } from '../../../services/authService';
import { getAiUsageOf, resetAiUsage } from '../../../services/aiUsageService';
import { AI_MONTHLY_LIMIT } from '../../../utils/roteiroQuota';
import { useAuth } from '../../../contexts/AuthContext';
import { isVipActive, vipUntilFromDateInput, vipUntilFromPreset, type VipPreset } from '../../../utils/vip';
import {
  MAX_PERIOD_CHANGES_PER_TERM, periodChangesUsed, releaseOnePeriodChange,
} from '../../../utils/academicTerm';

// Itens 6.26 (VIP) e 6.27 (limite de troca de período) no cadastro de um usuário encontrado na
// aba Usuários. O admin concede VIP por prazo; a validade vence sozinha.

const formatDate = (d: Date) => d.toLocaleDateString('pt-BR');

interface UserVipProps {
  user: UserProfile;
  onUserChange: (user: UserProfile) => void;
}

export const AdminUserVip: React.FC<UserVipProps> = ({ user, onUserChange }) => {
  const { currentUser } = useAuth();
  const [vip, setVip] = useState<VipRecord | null | undefined>(undefined);
  const [customDate, setCustomDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiUsage, setAiUsage] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setAiUsage(null);
    getAiUsageOf(user.uid).then((n) => { if (!cancelled) setAiUsage(n); }).catch(() => {});
    return () => { cancelled = true; };
  }, [user.uid]);

  const resetUsage = () => {
    if (!confirm(`Zerar os usos de IA deste mês de ${user.displayName || user.email}?`)) return;
    return run(async () => {
      await resetAiUsage(user.uid);
      setAiUsage(0);
    }, 'Não foi possível zerar o uso de IA.');
  };

  useEffect(() => {
    let cancelled = false;
    setVip(undefined);
    listVips()
      .then((all) => { if (!cancelled) setVip(all.find((v) => v.uid === user.uid) ?? null); })
      .catch(() => { if (!cancelled) setVip(null); });
    return () => { cancelled = true; };
  }, [user.uid]);

  const now = new Date();
  const active = isVipActive(vip, now);

  const run = async (action: () => Promise<void>, failMessage: string) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      console.error(failMessage, error);
      alert(`${failMessage} Verifique se sua conta tem o Custom Claim de admin e se as regras novas foram publicadas.`);
    } finally {
      setBusy(false);
    }
  };

  const grant = (until: Date | null) => {
    if (!until || !currentUser) return;
    return run(async () => {
      await grantVip(user.uid, until, currentUser.uid);
      setVip({ uid: user.uid, validUntil: until, grantedBy: currentUser.uid, grantedAt: new Date() });
      setCustomDate('');
    }, 'Não foi possível conceder o VIP.');
  };

  const revoke = () => {
    if (!confirm(`Revogar o VIP de ${user.displayName || user.email}?`)) return;
    return run(async () => {
      await revokeVip(user.uid);
      setVip(null);
    }, 'Não foi possível revogar o VIP.');
  };

  const used = periodChangesUsed(user.periodChanges, now);
  const releaseChange = () => {
    const next = releaseOnePeriodChange(user.periodChanges, now);
    if (!next) return;
    return run(async () => {
      await setUserPeriodChanges(user.uid, next);
      onUserChange({ ...user, periodChanges: next });
    }, 'Não foi possível liberar a troca.');
  };

  const presetButton = (preset: VipPreset, label: string) => (
    <button
      onClick={() => grant(vipUntilFromPreset(preset, new Date()))}
      disabled={busy}
      className="px-4 py-2 rounded-lg bg-white border border-gray-200 text-[10px] font-black uppercase tracking-widest text-[#003366] hover:border-[#D4A017] disabled:opacity-50"
    >
      {label}
    </button>
  );

  return (
    <div className="mt-6 pt-6 border-t border-gray-200 space-y-6">
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-3 flex items-center gap-1.5">
          <Crown size={12} className="text-[#D4A017]" /> Acesso VIP (simulados com IA)
        </p>
        {vip === undefined ? (
          <Loader2 size={16} className="animate-spin text-gray-300" />
        ) : (
          <>
            <p className="text-sm font-bold text-[#003366] mb-3">
              {active && vip?.validUntil
                ? <>VIP até <span className="text-[#D4A017]">{formatDate(vip.validUntil)}</span></>
                : vip?.validUntil
                  ? <span className="text-gray-500">VIP vencido em {formatDate(vip.validUntil)}</span>
                  : <span className="text-gray-500">Não é VIP</span>}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {presetButton('30d', active ? '+ 30 dias a partir de hoje' : 'Conceder 30 dias')}
              {presetButton('6m', active ? '6 meses a partir de hoje' : 'Conceder 6 meses')}
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-gray-200 text-xs font-bold text-[#003366] bg-white"
              />
              <button
                onClick={() => grant(vipUntilFromDateInput(customDate))}
                disabled={busy || !vipUntilFromDateInput(customDate)}
                className="px-4 py-2 rounded-lg bg-[#003366] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#D4A017] disabled:opacity-40"
              >
                Até esta data
              </button>
              {vip && (
                <button
                  onClick={revoke}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-50 disabled:opacity-40"
                >
                  Revogar
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">IA dos roteiros neste mês</p>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-bold text-[#003366]">
            {aiUsage === null ? '—' : `${aiUsage} de ${AI_MONTHLY_LIMIT} usos`}
          </span>
          {!!aiUsage && (
            <button
              onClick={resetUsage}
              disabled={busy}
              className="flex items-center gap-1 px-4 py-2 rounded-lg bg-white border border-gray-200 text-[10px] font-black uppercase tracking-widest text-[#003366] hover:border-[#D4A017] disabled:opacity-50"
            >
              <RotateCcw size={12} /> Zerar uso do mês
            </button>
          )}
        </div>
      </div>

      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">Trocas de período neste semestre</p>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-bold text-[#003366]">
            {used} de {MAX_PERIOD_CHANGES_PER_TERM} usadas
          </span>
          {used > 0 && (
            <button
              onClick={releaseChange}
              disabled={busy}
              className="flex items-center gap-1 px-4 py-2 rounded-lg bg-white border border-gray-200 text-[10px] font-black uppercase tracking-widest text-[#003366] hover:border-[#D4A017] disabled:opacity-50"
            >
              <RotateCcw size={12} /> Liberar mais uma troca
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// Lista de quem tem (ou teve) VIP — o "filtro só VIPs" da aba Usuários.
export const AdminVipList: React.FC<{ onPick: (email: string) => void }> = ({ onPick }) => {
  const [rows, setRows] = useState<{ vip: VipRecord; profile: UserProfile | null }[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    listVips()
      .then(async (vips) => {
        const profiles = await Promise.all(vips.map((v) => getProfileOnce(v.uid).catch(() => null)));
        if (!cancelled) {
          setRows(
            vips
              .map((vip, i) => ({ vip, profile: profiles[i] }))
              .sort((a, b) => (b.vip.validUntil?.getTime() ?? 0) - (a.vip.validUntil?.getTime() ?? 0))
          );
        }
      })
      .catch((error) => {
        console.error('Erro ao listar VIPs:', error);
        if (!cancelled) setRows([]);
      });
    return () => { cancelled = true; };
  }, []);

  if (rows === null) return <Loader2 size={16} className="animate-spin text-gray-300" />;
  if (rows.length === 0) return <p className="text-xs text-gray-400 font-medium">Nenhum VIP ainda.</p>;

  const now = new Date();
  return (
    <div className="flex flex-wrap gap-2">
      {rows.map(({ vip, profile }) => {
        const active = isVipActive(vip, now);
        return (
          <button
            key={vip.uid}
            onClick={() => profile?.email && onPick(profile.email)}
            disabled={!profile?.email}
            title={profile?.email ?? vip.uid}
            className={`text-left px-3 py-2 rounded-xl border text-xs font-bold ${active ? 'bg-amber-50 border-amber-200 text-[#003366]' : 'bg-gray-50 border-gray-100 text-gray-400'}`}
          >
            {profile?.displayName || profile?.email || vip.uid}
            <span className="block text-[9px] font-black uppercase tracking-widest mt-0.5">
              {vip.validUntil ? `${active ? 'até' : 'venceu'} ${formatDate(vip.validUntil)}` : 'sem data'}
            </span>
          </button>
        );
      })}
    </div>
  );
};

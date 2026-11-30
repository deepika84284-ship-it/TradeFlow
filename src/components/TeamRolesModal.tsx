import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Shield, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getTeamUsers, updateUserRole } from '../services/authService';
import { UserProfile, UserRole } from '../types/tradeflow';

interface TeamRolesModalProps {
  open: boolean;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

const ROLE_OPTIONS: UserRole[] = ['Admin', 'Manager', 'Staff'];

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  Admin: 'bg-secondary-fixed text-on-secondary-fixed',
  Manager: 'bg-emerald-100 text-emerald-800',
  Staff: 'bg-surface-container-high text-on-surface-variant',
};

export const TeamRolesModal: React.FC<TeamRolesModalProps> = ({
  open,
  onClose,
  onShowToast,
}) => {
  const { userProfile, permissions, refreshProfile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getTeamUsers();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load workspace team members.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadUsers();
    }
  }, [open, loadUsers]);

  if (!open) return null;

  const handleRoleChange = async (targetUser: UserProfile, nextRole: UserRole) => {
    setUpdatingId(targetUser.id);
    setError(null);
    try {
      const updated = await updateUserRole(targetUser.id, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: updated.role } : u))
      );
      if (targetUser.id === userProfile?.id) {
        await refreshProfile();
      }
      onShowToast(`Updated ${targetUser.full_name || targetUser.email} to ${nextRole}`);
    } catch (err: any) {
      setError(err?.message || 'Role update failed.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/40 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="team-roles-title"
        className="w-full max-w-2xl rounded-xl bg-surface-container-lowest border border-outline-variant/40 shadow-xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="px-5 py-4 border-b border-outline-variant/30 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h2 id="team-roles-title" className="font-display text-base font-semibold text-on-surface">
                Team &amp; Role Access Control
              </h2>
              <p className="text-xs text-on-surface-variant">
                Admin, Manager, and Staff permissions enforced by FastAPI backend
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={loadUsers}
              aria-label="Refresh users"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-3">
          {error && (
            <div className="rounded-lg bg-error-container border border-error/30 px-3 py-2 text-xs text-on-error-container font-medium">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-on-surface-variant">
              <Loader2 className="w-4 h-4 animate-spin text-secondary" />
              <span>Loading workspace members...</span>
            </div>
          ) : users.length === 0 ? (
            <div className="py-8 text-center text-xs text-on-surface-variant">
              No authenticated team members found yet.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {users.map((member) => (
                <div
                  key={member.id}
                  className="rounded-lg bg-surface-container-low border border-outline-variant/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-on-surface truncate">
                        {member.full_name || member.name || 'TradeFlow User'}
                      </span>
                      {member.id === userProfile?.id && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary-container text-on-primary">
                          You
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-on-surface-variant truncate">
                      {member.email || member.phone_number || 'No email'}
                      {member.company_name ? ` · ${member.company_name}` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {permissions.can_manage_roles ? (
                      <select
                        aria-label={`Role for ${member.full_name || member.email}`}
                        value={member.role}
                        disabled={updatingId === member.id}
                        onChange={(e) => handleRoleChange(member, e.target.value as UserRole)}
                        className="h-8 px-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-xs font-semibold text-on-surface focus:outline-none focus:border-secondary cursor-pointer disabled:opacity-60"
                      >
                        {ROLE_OPTIONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          ROLE_BADGE_STYLES[member.role] || ROLE_BADGE_STYLES.Staff
                        }`}
                      >
                        {member.role}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Check } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Modal } from './Modal';
import { Button } from './Button';

export function AccountModal({ isOpen, onClose }) {
  const { user, role } = useAuth();
  const isSuperAdmin = role === 'admin';

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingSelf, setSavingSelf] = useState(false);
  const [selfMessage, setSelfMessage] = useState('');
  const [selfError, setSelfError] = useState('');

  const [users, setUsers] = useState([]);
  const [draftPasswords, setDraftPasswords] = useState({});
  const [savingUserId, setSavingUserId] = useState('');
  const [usersMessage, setUsersMessage] = useState('');
  const [usersError, setUsersError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setSelfMessage('');
    setSelfError('');
    setUsersMessage('');
    setUsersError('');
    setDraftPasswords({});

    if (isSuperAdmin) {
      api
        .get('/auth/users')
        .then((res) => setUsers(res.users || []))
        .catch((err) => setUsersError(err.message || 'Failed to load users'));
    }
  }, [isOpen, isSuperAdmin]);

  const handleChangeOwnPassword = async (e) => {
    e.preventDefault();
    setSelfMessage('');
    setSelfError('');
    setSavingSelf(true);
    try {
      await api.patch('/auth/password', {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSelfMessage('Your password has been updated.');
    } catch (err) {
      setSelfError(err.message || 'Failed to update password');
    } finally {
      setSavingSelf(false);
    }
  };

  const handleUpdateOtherPassword = async (targetUser) => {
    const pw = String(draftPasswords[targetUser.id] || '');
    if (pw.length < 6) {
      setUsersError(`Password for @${targetUser.username} must be at least 6 characters.`);
      return;
    }
    setUsersMessage('');
    setUsersError('');
    setSavingUserId(targetUser.id);
    try {
      await api.patch(`/auth/users/${targetUser.id}/password`, { newPassword: pw });
      setDraftPasswords((prev) => ({ ...prev, [targetUser.id]: '' }));
      setUsersMessage(`Updated password for ${targetUser.name} (@${targetUser.username}).`);
    } catch (err) {
      setUsersError(err.message || 'Failed to update user password');
    } finally {
      setSavingUserId('');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Account & Password Security" maxWidth="max-w-xl">
      <div className="space-y-6">
        <form onSubmit={handleChangeOwnPassword} className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-[#061B3F] dark:text-white">
            <KeyRound className="w-4 h-4 text-[#0E8F96]" />
            <span>Change My Password ({user?.username ? `@${user.username}` : user?.name})</span>
          </div>

          {selfError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {selfError}
            </div>
          )}
          {selfMessage && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{selfMessage}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={savingSelf}>
              {savingSelf ? 'Updating...' : 'Update My Password'}
            </Button>
          </div>
        </form>

        {isSuperAdmin && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#061B3F] dark:text-white">
              <ShieldCheck className="w-4 h-4 text-[#0E8F96]" />
              <span>Manage All User Passwords</span>
            </div>

            {usersError && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {usersError}
              </div>
            )}
            {usersMessage && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                {usersMessage}
              </div>
            )}

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#061B3F] dark:text-white truncate">
                        {u.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-teal-50 dark:bg-teal-500/20 text-[#0E8F96] dark:text-teal-300">
                        {u.role}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">@{u.username}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="password"
                      placeholder="New password (6+ chars)"
                      value={draftPasswords[u.id] || ''}
                      onChange={(e) =>
                        setDraftPasswords((prev) => ({ ...prev, [u.id]: e.target.value }))
                      }
                      className="w-44 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingUserId === u.id}
                      onClick={() => handleUpdateOtherPassword(u)}
                    >
                      {savingUserId === u.id ? 'Saving...' : 'Set'}
                    </Button>
                  </div>
                </div>
              ))}
              {users.length === 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">No user accounts found.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

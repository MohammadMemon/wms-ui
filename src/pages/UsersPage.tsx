import React, { useCallback, useEffect, useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { api, ApiError, AuthUser, Role } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<Role>('technician');

  const [editUser, setEditUser] = useState<AuthUser | null>(null);
  const [editError, setEditError] = useState('');
  const [editRole, setEditRole] = useState<Role>('technician');
  const [editPassword, setEditPassword] = useState('');

  const loadUsers = useCallback(async () => {
    try {
      setUsers(await api.getUsers());
      setError('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load users.');
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    try {
      await api.createUser({ username: newUsername, password: newPassword, role: newRole });
      setCreateOpen(false);
      setNewUsername('');
      setNewPassword('');
      setNewRole('technician');
      await loadUsers();
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : 'Failed to create user.');
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setEditError('');
    try {
      const payload: { role?: Role; password?: string } = { role: editRole };
      if (editPassword.trim()) payload.password = editPassword;
      await api.updateUser(editUser.id, payload);
      setEditUser(null);
      setEditPassword('');
      await loadUsers();
    } catch (err) {
      setEditError(err instanceof ApiError ? err.message : 'Failed to update user.');
    }
  };

  const handleDelete = async (u: AuthUser) => {
    try {
      await api.deleteUser(u.id);
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete user.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold tracking-tight text-slate-900">User Management</h1>
        <Button onClick={() => { setCreateError(''); setCreateOpen(true); }}>
          <UserPlus className="h-4 w-4" />
          Create User
        </Button>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.username}</TableCell>
                  <TableCell>
                    <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{u.role}</span>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditError('');
                          setEditUser(u);
                          setEditRole(u.role);
                          setEditPassword('');
                        }}
                      >
                        Edit / Reset
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={u.id === currentUser?.id}
                        onClick={() => handleDelete(u)}
                        className="text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        aria-label="Delete user"
                        title="Delete user"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen} title="Create User">
        <form onSubmit={handleCreate} className="space-y-3">
          {createError && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {createError}
            </div>
          )}
          <div className="space-y-1">
            <label htmlFor="new_username" className="text-sm font-medium text-slate-700">
              Username
            </label>
            <Input
              id="new_username"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="new_password" className="text-sm font-medium text-slate-700">
              Password
            </label>
            <Input
              id="new_password"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="new_role" className="text-sm font-medium text-slate-700">
              Role
            </label>
            <select
              id="new_role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as Role)}
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm"
            >
              <option value="technician">Technician</option>
              <option value="auditor">Auditor</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(editUser)}
        onOpenChange={(open) => {
          if (!open) setEditUser(null);
        }}
        title={`Edit ${editUser?.username ?? ''}`}
      >
        <form onSubmit={handleEdit} className="space-y-3">
          {editError && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {editError}
            </div>
          )}
          <div className="space-y-1">
            <label htmlFor="edit_role" className="text-sm font-medium text-slate-700">
              Role
            </label>
            <select
              id="edit_role"
              value={editRole}
              onChange={(e) => setEditRole(e.target.value as Role)}
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm"
            >
              <option value="technician">Technician</option>
              <option value="auditor">Auditor</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="edit_password" className="text-sm font-medium text-slate-700">
              New Password (optional)
            </label>
            <Input
              id="edit_password"
              type="password"
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              placeholder="Leave blank to keep current"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditUser(null)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

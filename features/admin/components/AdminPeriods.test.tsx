import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Period } from '../../../types';
import AdminPeriods from './AdminPeriods';

it('mexer só no brasão não apaga o emoji do período', async () => {
  vi.stubGlobal('alert', vi.fn());
  const onUpdateIcon = vi.fn(async () => {});
  const onUpdateCrest = vi.fn(async () => {});
  const period = { id: 'periodo4', name: '4º Período', icon: '💊' } as Period;
  render(<AdminPeriods periods={[period]} onUpdateIcon={onUpdateIcon} onUpdateCrest={onUpdateCrest} />);

  fireEvent.change(screen.getByPlaceholderText(/^Brasão/), { target: { value: '/turma8.jpg' } });
  expect(screen.getByPlaceholderText('Emoji')).toHaveValue('💊');
  fireEvent.click(screen.getByRole('button', { name: /Salvar/ }));

  await waitFor(() => expect(onUpdateCrest).toHaveBeenCalledWith('periodo4', '/turma8.jpg'));
  expect(onUpdateIcon).not.toHaveBeenCalled();
});

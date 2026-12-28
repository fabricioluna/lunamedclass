import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EntranceView from './EntranceView';
import VipHubView from '../vip/VipHubView';
import ProtectedRoute from '../auth/ProtectedRoute';
import { PERIODS } from '../../data/periods';

const auth = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => auth.current }));
vi.mock('../../contexts/DataContext', () => ({ useData: () => ({ periods: PERIODS }) }));

const visitor = { currentUser: null, userProfile: null, isVip: false, isAdmin: false, vipUntil: null, isLoadingAuth: false };
const student = (over = {}) => ({ ...visitor, currentUser: { uid: 'a' }, userProfile: { role: 'student', periodId: 'periodo3' }, ...over });
const show = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => { auth.current = visitor; });

describe('entrada', () => {
  it('visitante vê as duas portas', () => {
    show(<EntranceView />);
    expect(screen.getByRole('link', { name: /LunaMed VIP/ })).toHaveAttribute('href', '/vip');
    expect(screen.getByRole('link', { name: /Alunos FMS/ })).toHaveAttribute('href', '/fms');
  });

  it('aluno vê o próprio período na porta FMS', () => {
    auth.current = student();
    show(<EntranceView />);
    expect(screen.getByText(/Ir para o 3º Período/)).toBeInTheDocument();
  });
});

describe('vitrine VIP', () => {
  it('mostra cadeado em tudo para quem não assina', () => {
    auth.current = student();
    show(<VipHubView />);
    expect(screen.getAllByText('VIP')).toHaveLength(5);
    expect(screen.getByRole('link', { name: /Banco de questões/ })).toHaveAttribute('href', '/vip/questoes');
    expect(screen.getByText(/ainda não é VIP/)).toBeInTheDocument();
  });

  it('assinante vê a validade e nenhum cadeado', () => {
    auth.current = student({ isVip: true, vipUntil: new Date(2027, 4, 10) });
    show(<VipHubView />);
    expect(screen.getByText(/10\/05\/2027/)).toBeInTheDocument();
    expect(screen.queryByText('VIP')).toBeNull();
  });
});

describe('login por porta', () => {
  it('a porta VIP não pede período no cadastro nem a quem já entrou', async () => {
    const registerWithEmail = vi.fn();
    auth.current = { ...visitor, registerWithEmail };
    const { unmount } = show(<ProtectedRoute askPeriod={false} area="LunaMed VIP">conteúdo</ProtectedRoute>);
    fireEvent.click(screen.getByRole('button', { name: 'Criar Perfil' }));
    expect(screen.queryByText('Selecione seu Período Atual')).toBeNull();
    const type = (label: string, value: string) => fireEvent.change(screen.getByPlaceholderText(label), { target: { value } });
    type('Seu Nome Completo', 'Ana'); type('Usuário (E-mail)', 'a@b.c'); type('Senha', '123456'); type('Confirme sua Senha', '123456');
    fireEvent.submit(screen.getByPlaceholderText('Senha').closest('form')!);
    expect(registerWithEmail).toHaveBeenCalledWith('Ana', 'a@b.c', '123456', undefined);
    unmount();

    auth.current = student({ userProfile: { role: 'student' } });
    show(<ProtectedRoute askPeriod={false}>conteúdo</ProtectedRoute>);
    expect(screen.getByText('conteúdo')).toBeInTheDocument();
  });

  it('a porta FMS continua pedindo o período', () => {
    auth.current = student({ userProfile: { role: 'student' } });
    show(<ProtectedRoute>conteúdo</ProtectedRoute>);
    expect(screen.queryByText('conteúdo')).toBeNull();
    expect(screen.getByText(/Selecione seu Período Atual/)).toBeInTheDocument();
  });
});

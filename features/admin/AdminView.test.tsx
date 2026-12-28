import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import AdminView from './AdminView';
import { PERIODS } from '../../data/periods';

const labs = vi.hoisted(() => ({ current: [] as unknown[] }));
const nothing = vi.hoisted(() => (onData: (items: unknown[]) => void) => { onData([]); return () => {}; });

vi.mock('../../firebase', () => ({ default: {}, firestoreDB: {}, auth: {} }));
vi.mock('firebase/firestore', async (original) => ({
  ...(await original<object>()),
  collection: () => ({}), doc: () => ({}), query: () => ({}), where: () => ({}), orderBy: () => ({}), limit: () => ({}),
  getDocs: async () => ({ docs: [], empty: true, size: 0 }), getCountFromServer: async () => ({ data: () => ({ count: 0 }) }), getDoc: async () => ({ exists: () => false, data: () => undefined }),
  onSnapshot: () => () => {},
}));
vi.mock('../../services/labService', () => ({
  subscribeToLabSimulations: (onData: (items: unknown[]) => void) => { onData(labs.current); return () => {}; },
}));
vi.mock('../../services/questionsService', () => ({ subscribeToQuestions: nothing }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ isAdmin: true, isLoadingAuth: false, currentUser: { uid: 'a' } }) }));
vi.mock('../../contexts/DataContext', () => ({
  useData: () => ({ periods: PERIODS, disciplines: [], areasConhecimento: [], subareasConhecimento: [] }),
}));

const TABS = ['Visão geral', 'Usuários', 'Estatísticas', 'Questões', 'Banco VIP', 'OSCE', 'Materiais', 'Erros reportados', 'Períodos', 'Acessos', 'Classificação', 'Plantão Virtual'];
const tabNames = () => [...screen.getByRole('navigation').querySelectorAll('button')].map((b) => b.textContent?.trim());

describe('AdminView', () => {
  it('mostra só as abas em uso e todas abrem', () => {
    labs.current = [];
    render(<AdminView onBack={() => {}} />);
    expect(tabNames()).toEqual(TABS);
    for (const name of TABS) {
      const tab = [...screen.getByRole('navigation').querySelectorAll('button')].find((b) => b.textContent?.trim() === name)!;
      fireEvent.click(tab);
      expect(tab.className).toContain('bg-[#003366]');
    }
  });

  it('oferece apagar o Lab antigo só enquanto houver acervo', () => {
    labs.current = [{ id: 'l1', questions: [{}, {}] }];
    render(<AdminView onBack={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Apagar Lab antigo' }));
    expect(screen.getByText(/1 práticas com 2 peças/)).toBeInTheDocument();
  });
});

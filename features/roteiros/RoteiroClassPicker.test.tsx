import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import RoteiroClassPicker from './RoteiroClassPicker';

vi.mock('../../contexts/DataContext', () => ({
  useData: () => ({
    periods: [{ id: 'p4', name: '4º Período' }, { id: 'p5', name: '5º Período' }],
    disciplines: [
      { id: 'uc8', periodId: 'p4', title: 'UC VIII' },
      { id: 'uc9', periodId: 'p5', title: 'UC IX' },
      { id: 'oculta', periodId: 'p5', title: 'Oculta', isHidden: true },
    ],
  }),
}));

describe('RoteiroClassPicker', () => {
  it('lista só as UCs (visíveis) do período escolhido', () => {
    render(<RoteiroClassPicker value={{ periodId: 'p5', disciplineId: '' }} onChange={() => {}} />);
    const uc = screen.getByLabelText('UC') as HTMLSelectElement;
    expect([...uc.options].map((o) => o.text)).toEqual(['UC / disciplina (opcional)', 'UC IX']);
  });

  it('trocar o período apaga a UC de outro período', () => {
    const onChange = vi.fn();
    render(<RoteiroClassPicker value={{ periodId: 'p5', disciplineId: 'uc9' }} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Período'), { target: { value: 'p4' } });
    expect(onChange).toHaveBeenCalledWith({ periodId: 'p4', disciplineId: '' });
  });

  it('sem período, a UC fica desabilitada', () => {
    render(<RoteiroClassPicker value={{ periodId: '', disciplineId: '' }} onChange={() => {}} />);
    expect((screen.getByLabelText('UC') as HTMLSelectElement).disabled).toBe(true);
  });
});

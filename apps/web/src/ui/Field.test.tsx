import '../test/uiSdk.ts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Field } from './Field.tsx';

function describedBy(element: HTMLElement): string {
  return (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' | ');
}

describe('Field', () => {
  it('links label, description and error to the input', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Field
          name="name"
          label="Name"
          description="First and last name."
          errors={{ valueMissing: 'Please enter a name.' }}
          required
          data-testid="name"
        />
        <button type="submit">Save</button>
      </form>,
    );

    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).toBe(screen.getByTestId('name'));
    expect(describedBy(input)).toBe('First and last name.');
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(screen.queryByText('Please enter a name.')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(describedBy(input)).toContain('Please enter a name.');
    expect(document.activeElement).toBe(input);

    await user.type(input, 'Berger');

    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(screen.queryByText('Please enter a name.')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows the error for a wrong email address', async () => {
    const user = userEvent.setup();
    render(
      <form onSubmit={(event) => event.preventDefault()}>
        <Field
          name="email"
          type="email"
          label="Email"
          errors={{ typeMismatch: 'Please enter an email address.' }}
        />
        <button type="submit">Save</button>
      </form>,
    );
    const input = screen.getByRole('textbox', { name: 'Email' });

    await user.type(input, 'no-address');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(describedBy(input)).toContain('Please enter an email address.');
  });
});

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BuilderLeadsService } from './builder-leads.service';
import { CreateBuilderLeadDto } from './dto';

const valid = {
  contactName: 'Test Person',
  company: 'Example Builders',
  city: 'Pune',
  email: ' Sales@Example.com ',
  phone: '9000000000',
  consent: true,
};

function make(created: number) {
  const prisma = { builderLead: { createMany: jest.fn().mockResolvedValue({ count: created }) } };
  const email = { send: jest.fn() };
  return { service: new BuilderLeadsService(prisma as never, email as never), prisma, email };
}

describe('builder leads', () => {
  it('accepts a complete answer and tidies the email', async () => {
    const dto = plainToInstance(CreateBuilderLeadDto, valid);
    expect(await validate(dto)).toEqual([]);
    expect(dto.email).toBe('sales@example.com');
  });

  it('refuses a missing consent, a bad email and a bad phone', async () => {
    const dto = plainToInstance(CreateBuilderLeadDto, { ...valid, consent: false, email: 'nope', phone: '123' });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property).sort()).toEqual(['consent', 'email', 'phone']);
  });

  it('saves and tells info@ once', async () => {
    const { service, email, prisma } = make(1);
    await service.create(plainToInstance(CreateBuilderLeadDto, valid));
    expect(prisma.builderLead.createMany).toHaveBeenCalled();
    expect(email.send).toHaveBeenCalledWith('info@bhavano.com', expect.stringContaining('Example Builders'), expect.any(String));
  });

  it('takes a plot layout seller and refuses an unknown kind', async () => {
    expect(await validate(plainToInstance(CreateBuilderLeadDto, { ...valid, sells: 'plots' }))).toEqual([]);
    const errors = await validate(plainToInstance(CreateBuilderLeadDto, { ...valid, sells: 'boats' }));
    expect(errors.map((e) => e.property)).toEqual(['sells']);
  });

  it('does not email a repeat', async () => {
    const { service, email } = make(0);
    await service.create(plainToInstance(CreateBuilderLeadDto, valid));
    expect(email.send).not.toHaveBeenCalled();
  });
});

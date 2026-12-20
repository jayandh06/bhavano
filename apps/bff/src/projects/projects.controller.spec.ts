import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

/** The request rules as main.ts applies them: what reaches the service, and what is turned away. */
describe('ProjectsController over HTTP', () => {
  const service = { enquire: jest.fn(), record: jest.fn() };
  let app: INestApplication;
  const good = { name: 'Asha', phone: '9876543210', consent: true };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }])],
      controllers: [ProjectsController],
      providers: [{ provide: ProjectsService, useValue: service }],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    service.enquire.mockResolvedValue({ ok: true });
  });

  const enquire = (body: object) =>
    request(app.getHttpServer()).post('/projects/sample/enquiries').send(body);

  it('passes on a complete enquiry', async () => {
    await enquire(good).expect(201);
    expect(service.enquire).toHaveBeenCalledWith('sample', {
      name: 'Asha',
      phone: '9876543210',
    });
  });

  it('refuses one without consent or with a bad number', async () => {
    await enquire({ ...good, consent: false }).expect(400);
    await enquire({ ...good, consent: 'true' }).expect(400);
    await enquire({ ...good, phone: '12345' }).expect(400);
    expect(service.enquire).not.toHaveBeenCalled();
  });

  it('swallows a bot that filled the hidden field', async () => {
    await enquire({ ...good, website: 'http://spam.example' }).expect(201);
    expect(service.enquire).not.toHaveBeenCalled();
  });

  it('counts only known events', async () => {
    const event = (body: object) =>
      request(app.getHttpServer()).post('/projects/sample/events').send(body);
    await event({ placement: 'browse', type: 'view' }).expect(204);
    await event({ placement: 'elsewhere', type: 'view' }).expect(400);
    expect(service.record).toHaveBeenCalledTimes(1);
  });
});

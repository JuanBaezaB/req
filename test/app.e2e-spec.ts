import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { AppModule } from './../src/app.module';
import * as request from 'supertest';
import * as headers from '../test/mocks/headers.json';
const url = '/catalogo';
describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  }, 70000);
  describe('/pagos/catalogo (GET)', () => {
    it('must return status 200 when operation is successful', () => {
      return request(app.getHttpServer()).get(url).set(headers).expect(200);
    });
  });
  afterAll(async () => {
    await app.close();
  });
});

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Enable CORS
  app.enableCors({
    origin: 'http://localhost:3000',
    credentials: true,
  });
  
  // Use port 3001 for backend
  await app.listen(3001);
  console.log('🚀 Backend server is running on http://localhost:3001');
}
bootstrap();
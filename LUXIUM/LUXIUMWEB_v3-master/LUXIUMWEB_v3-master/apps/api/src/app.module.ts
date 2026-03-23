import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { CatalogModule } from './catalog/catalog.module';
import { BookingsModule } from './bookings/bookings.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('DB_HOST', 'localhost'),
        port: config.get<number>('DB_PORT', 5432),
        username: config.get('DB_USER', 'luxium'),
        password: config.get('DB_PASSWORD', 'luxiumdev'),
        database: config.get('DB_NAME', 'luxium'),
        autoLoadEntities: true,
        synchronize: true, // solo dev — en producción usar migraciones
      }),
    }),
    AuthModule,
    UsersModule,
    CatalogModule,
    BookingsModule,
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
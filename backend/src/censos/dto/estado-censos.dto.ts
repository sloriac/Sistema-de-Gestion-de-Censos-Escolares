import { IsMongoId, IsOptional, IsString } from 'class-validator';

export class EstadoCensosDto {
    @IsOptional()
    @IsString({ message: 'La región debe ser texto' })
    region?: string;

    @IsOptional()
    @IsMongoId({ message: 'El centro no es válido' })
    centro?: string;
}

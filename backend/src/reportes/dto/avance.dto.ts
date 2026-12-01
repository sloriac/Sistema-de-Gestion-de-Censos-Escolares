import { IsMongoId, IsOptional } from 'class-validator';

export class AvanceDto {
    @IsOptional()
    @IsMongoId({ message: 'El centro no es válido' })
    centroId?: string;
}
import type { MemoryType } from "./memory-type";
import type { MemoryScope } from "./memory-scope";
import type { MemoryProvenance } from "./memory-provenance";
import type { MemoryMetadata } from "./memory-metadata";


export interface Memory {
    id : string;
    content : string;
    type : MemoryType;
    scope: MemoryScope;
    
    importance : number;
    confidence : number;

    provenance: MemoryProvenance;
    metadata?: MemoryMetadata;

    createdAt: Date;
    updatedAt: Date;

}

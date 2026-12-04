import { queryOptions } from "@tanstack/react-query";
import { getAnalysis, getDocument, listAnalyses, listDocuments } from "./legal.functions";

export const documentsQuery = () => queryOptions({ queryKey: ["documents"], queryFn: () => listDocuments() });
export const documentQuery = (id: string) => queryOptions({ queryKey: ["document", id], queryFn: () => getDocument({ data: { id } }) });
export const analysesQuery = () => queryOptions({ queryKey: ["analyses"], queryFn: () => listAnalyses() });
export const analysisQuery = (id: string) => queryOptions({ queryKey: ["analysis", id], queryFn: () => getAnalysis({ data: { id } }) });

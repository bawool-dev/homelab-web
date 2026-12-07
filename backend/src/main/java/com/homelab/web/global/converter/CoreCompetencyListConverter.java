package com.homelab.web.global.converter;

import com.fasterxml.jackson.core.type.TypeReference;
import com.homelab.web.domain.profile.dto.CoreCompetencyDto;
import jakarta.persistence.Converter;

import java.util.List;

@Converter
public class CoreCompetencyListConverter extends AbstractJsonListConverter<CoreCompetencyDto> {

    @Override
    protected TypeReference<List<CoreCompetencyDto>> typeReference() {
        return new TypeReference<>() {};
    }
}
